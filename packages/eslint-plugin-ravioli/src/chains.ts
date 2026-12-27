// The view chains of a file (`LN2`): where the entry is called, the words that follow, where the chain ends.
import { Node, SourceCode, Variable, isMemberOf, memberName, outermost, unwrap, writtenText } from './ast'
import { ENTRY, MODULES, WORDS } from './names'

export interface Word {
  name: string
  args: Node[]
  /** as the messages name it: `where[0]` (`LN8`: from 0, `with` not counted) */
  label: string
}

export interface Chain {
  /** the call of the entry */
  start: Node
  /** the last call of the chain */
  end: Node
  words: Word[]
}

export interface Entries {
  chains: Chain[]
  /** the places where the entry is named without being called (`entry-renamed`) */
  renamed: Node[]
  /** the variables that are the entry itself */
  variables: Set<Variable>
}

const KNOWN = new Set<string>(Object.values(WORDS))

function chainFrom(start: Node): Chain {
  const words: Word[] = []
  let end = start
  let index = 0
  for (;;) {
    const member = outermost(end)
    if (!isMemberOf(member)) break
    const access = member.parent as Node
    const call = outermost(access).parent
    const name = memberName(access)
    if (!call || call.type !== 'CallExpression' || call.callee !== outermost(access)) break
    if (name === undefined || !KNOWN.has(name)) break
    words.push({ name, args: call.arguments, label: `${name}[${index}]` })
    if (name !== WORDS.with) index += 1
    end = call
  }
  return { start, end, words }
}

function inTypePosition(identifier: Node): boolean {
  const type = identifier.parent?.type
  return type === 'TSTypeQuery' || type === 'TSQualifiedName'
}

/** False only for `const { a } = R`, which names what it takes, and not the entry. */
function takesEntry(parent: Node, value: Node): boolean {
  if (parent.type !== 'VariableDeclarator' || parent.init !== value || parent.id.type !== 'ObjectPattern') return true
  return parent.id.properties.some((p: Node) => p.type === 'RestElement' || p.computed || (p.key?.name ?? p.key?.value) === ENTRY)
}

export function findEntries(sourceCode: SourceCode, imports: Node[]): Entries {
  const found: Entries = { chains: [], renamed: [], variables: new Set() }

  const use = (node: Node): void => {
    const value = outermost(node)
    const parent = value.parent
    if (parent && parent.type === 'CallExpression' && parent.callee === value) found.chains.push(chainFrom(parent))
    else found.renamed.push(node)
  }

  for (const declaration of imports) {
    if (!MODULES.includes(declaration.source.value) || declaration.importKind === 'type') continue
    for (const specifier of declaration.specifiers as Node[]) {
      const namespace = specifier.type === 'ImportNamespaceSpecifier'
      const entry =
        specifier.type === 'ImportSpecifier' &&
        (specifier.imported.name ?? specifier.imported.value) === ENTRY &&
        specifier.importKind !== 'type'
      if (!namespace && !entry) continue
      for (const variable of sourceCode.getDeclaredVariables(specifier)) {
        if (entry) found.variables.add(variable)
        for (const reference of variable.references) {
          const identifier = reference.identifier
          if (reference.isValueReference === false || inTypePosition(identifier)) continue
          if (entry) use(identifier)
          else {
            const value = outermost(identifier)
            const parent = value.parent as Node
            if (isMemberOf(value) && memberName(parent) === ENTRY) use(parent)
            // the namespace used whole, or taken apart in a way that gives the entry
            else if (!isMemberOf(value) && takesEntry(parent, value)) found.renamed.push(identifier)
          }
        }
      }
    }
  }
  found.chains.sort((a, b) => a.start.range[0] - b.start.range[0])
  return found
}

/** A value kept in a variable and then continued, or given to a function. */
function continued(variable: Variable): boolean {
  return variable.references.some(({ identifier }) => {
    const value = outermost(identifier)
    const parent = value.parent
    if (!parent) return false
    if (isMemberOf(value)) {
      const call = outermost(parent).parent
      return !!call && call.type === 'CallExpression' && KNOWN.has(memberName(parent) ?? '')
    }
    return parent.type === 'CallExpression' && parent.arguments.includes(value)
  })
}

// Expressions that hand the value of one of their parts on.
function passesOn(node: Node, child: Node): boolean {
  if (node.type === 'ConditionalExpression') return node.test !== child
  return node.type === 'LogicalExpression' || (node.type === 'SequenceExpression' && node.expressions.at(-1) === child)
}

/** `chain-escapes`: the chain does not end in the expression where it starts (`LN11`). */
export function escapes(chain: Chain, sourceCode: SourceCode): boolean {
  let value = outermost(chain.end)
  while (value.parent && passesOn(value.parent, value)) value = outermost(value.parent)
  const parent = value.parent
  if (!parent) return false
  switch (parent.type) {
    case 'CallExpression':
    case 'NewExpression':
      // the collection of a `join` is not a chain that goes on elsewhere
      return parent.arguments.includes(value) && !(parent.callee.type === 'MemberExpression' && memberName(parent.callee) === WORDS.join)
    // continued by a member that is not a word, or whose name is computed
    case 'MemberExpression':
      return parent.object === value
    case 'ReturnStatement':
      return true
    case 'ArrowFunctionExpression':
      return parent.body === value
    case 'VariableDeclarator':
      return sourceCode.getDeclaredVariables(parent).some(continued)
    case 'AssignmentExpression':
      return parent.right === value
    default:
      return false
  }
}

// ---------------------------------------------------------------- two chains, one key (`LN4`, `same-key-chains`)

function text(sourceCode: SourceCode, node: Node): string {
  return sourceCode
    .getTokens(node)
    .map(token => token.value)
    .join(' ')
}

/** Everything of the chain that is not a function (`VW3`). */
function shape(sourceCode: SourceCode, chain: Chain): string {
  const parts = [chain.start.arguments[0] ? text(sourceCode, chain.start.arguments[0]) : '']
  for (const { name, args } of chain.words) {
    const written = (node: Node | undefined, missing: string): string =>
      node === undefined ? missing : (writtenText(node) ?? text(sourceCode, node))
    if (name === WORDS.orderBy) {
      const key = args[0] && writtenText(args[0])
      parts.push(`${name}(${key === undefined ? 'function' : `'${key}'`},${written(args[1], 'asc')})`)
    } else if (name === WORDS.join) {
      // a `join` with a fourth argument is another shape (VIEWS-JOIN, JK8, JK10); `undefined` is none
      const by = args[3] && text(sourceCode, args[3]) !== 'undefined' ? ',by' : ''
      parts.push(`${name}(${written(args[0], '')},${args[1] ? text(sourceCode, args[1]) : ''}${by})`)
    } else if (name === WORDS.groupBy) {
      parts.push(`${name}(${aggregates(sourceCode, args[1])})`)
    } else parts.push(name)
  }
  return JSON.stringify(parts)
}

/** The names and kinds of the aggregates of a `groupBy`, or its text when they cannot be read in place. */
function aggregates(sourceCode: SourceCode, node: Node | undefined): string {
  if (!node) return ''
  const fn = unwrap(node)
  const body = fn.body && unwrap(fn.body)
  if (!body || body.type !== 'ObjectExpression') return text(sourceCode, node)
  return (body.properties as Node[])
    .map(property => {
      if (!property.value) return text(sourceCode, property)
      const callee = property.value.type === 'CallExpression' ? property.value.callee : undefined
      const kind = callee ? (callee.type === 'MemberExpression' ? memberName(callee) : callee.name) : ''
      return `${text(sourceCode, property.key)}:${kind}`
    })
    .join(',')
}

interface Placed {
  chain: Chain
  key: string
  owner: Node | null
  shape: string
  text: string
}

function ancestors(node: Node): Node[] {
  const path: Node[] = []
  for (let n: Node | null | undefined = node; n; n = n.parent) path.unshift(n)
  return path
}

/** The key of the result, with the keys above it, that receives the value of the chain. */
function keyOf(chain: Chain): string | undefined {
  const keys: string[] = []
  let value = outermost(chain.end)
  for (;;) {
    const parent = value.parent
    if (!parent) break
    if (passesOn(parent, value) || parent.type === 'ObjectExpression') value = outermost(parent)
    else if (parent.type === 'Property' && parent.value === value) {
      const key = parent.computed ? undefined : (parent.key.name ?? parent.key.value)
      if (key === undefined) return undefined
      keys.unshift(String(key))
      value = parent
    } else break
  }
  return keys.length ? keys.join('.') : undefined
}

/** True when no run goes through both places: two branches, two cases, two `return`. */
function exclusive(a: Node, b: Node): boolean {
  const left = ancestors(a)
  const right = ancestors(b)
  let i = 0
  while (i < left.length && left[i] === right[i]) i++
  const common = left[i - 1]
  const [first, second] = [left[i], right[i]]
  if (!common || !first || !second) return false
  if (common.type === 'ConditionalExpression' || common.type === 'IfStatement')
    return first !== common.test && second !== common.test
  if (common.type === 'SwitchStatement') return first.type === 'SwitchCase' && second.type === 'SwitchCase'
  const returnOf = (path: Node[]): boolean => path.slice(i).some(n => n.type === 'ReturnStatement')
  return returnOf(left) && returnOf(right)
}

export function sameKeyChains(sourceCode: SourceCode, chains: Chain[]): { node: Node; key: string }[] {
  const placed: Placed[] = []
  for (const chain of chains) {
    const key = keyOf(chain)
    if (key === undefined) continue
    const owner = ancestors(chain.start)
      .reverse()
      .find(n => n.type.endsWith('FunctionExpression') || n.type === 'FunctionDeclaration')
    placed.push({ chain, key, owner: owner ?? null, shape: shape(sourceCode, chain), text: text(sourceCode, chain.end) })
  }
  const reports: { node: Node; key: string }[] = []
  const reported = new Set<Placed>()
  placed.forEach((one, i) => {
    if (reported.has(one)) return
    for (const other of placed.slice(i + 1)) {
      if (other.owner !== one.owner || other.key !== one.key || other.shape !== one.shape) continue
      if (other.text === one.text || !exclusive(one.chain.start, other.chain.start)) continue
      reports.push({ node: other.chain.start, key: one.key })
      // one report for the whole set of chains of this key and shape
      for (const same of placed)
        if (same.owner === one.owner && same.key === one.key && same.shape === one.shape) reported.add(same)
      break
    }
  })
  return reports
}
