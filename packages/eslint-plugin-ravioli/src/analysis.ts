// The walk the two rules share: it finds the view functions of a file, follows what they lead to (`LN5`), and
// judges each function once. What it can judge is reported by `pure-view-function` (`LN3`, `LN4`), what it
// recognises and cannot verify by `unverified-view-function` (`LN11`).
import {
  Node,
  Reference,
  Scope,
  SourceCode,
  Variable,
  findVariable,
  inTypeQuery,
  isCallee,
  isFunction,
  isMemberOf,
  isWithin,
  memberName,
  outermost,
  unwrap,
  writtenText,
} from './ast'
import { Chain, Entries, escapes, findEntries, sameKeyChains } from './chains'
import { Content, accessPath, contentOf, firstWrite, isAssignTarget, isPlainUse, writesMember } from './content'
import { PureId, UnverifiedId } from './messages'
import { MODULES, WORDS } from './names'

/** The globals of `LN3`; `Date` is judged by its use. */
const GLOBALS = new Set([
  'undefined', 'NaN', 'Infinity', 'Math', 'Number', 'String', 'Boolean', 'BigInt', 'Object', 'Array', 'JSON', 'Map',
  'Set', 'RegExp', 'Intl', 'Symbol', 'URL', 'Error', 'TypeError', 'RangeError', 'isNaN', 'isFinite', 'parseInt',
  'parseFloat', 'encodeURIComponent', 'decodeURIComponent', 'console',
]) // prettier-ignore

/** The methods that call what they are given first (`imported-call`). */
const CALLS_ITS_ARGUMENT = new Set([
  'map', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'some', 'every', 'flatMap', 'forEach', 'reduce',
  'reduceRight', 'sort', 'toSorted',
]) // prettier-ignore

export interface Options {
  allowGlobals?: string[]
  verified?: Record<string, string[]>
}

export type Report =
  | { rule: 'pure'; node: Node; messageId: PureId; data: Record<string, string> }
  | { rule: 'unverified'; node: Node; messageId: UnverifiedId; data: Record<string, string> }

export interface Collected {
  imports: Node[]
  functions: Node[]
  thises: Node[]
  /** `import(…)` and `require(…)` */
  loads: Node[]
}

/** What a name of the file stands for, seen from the function that reads it. */
type Binding =
  | { kind: 'global' }
  | { kind: 'import'; source: string; imported: string }
  /** a function of the file that is followed (`LN5`) */
  | { kind: 'function'; node: Node }
  /** a binding of the module that can change */
  | { kind: 'changing' }
  /** a binding of the module that cannot change; `variable`: a `const`, whose content may be written */
  | { kind: 'constant'; content: Content; variable?: Variable }
  /** a parameter or a variable of an enclosing function */
  | { kind: 'around' }

function isModuleLevel(scope: Scope): boolean {
  for (let s: Scope | null = scope; s; s = s.upper) {
    if (s.type === 'module' || s.type === 'global') return true
    if (s.type === 'function' || s.type === 'function-expression-name') return false
  }
  return true
}

function importOf(variable: Variable): { source: string; imported: string } {
  const def = variable.defs[0]
  if (def.node.type === 'TSImportEqualsDeclaration')
    return { source: def.node.moduleReference.expression?.value ?? '', imported: variable.name }
  const specifier = def.node
  return {
    source: (def.parent as Node).source.value,
    imported:
      specifier.type === 'ImportSpecifier' ? (specifier.imported.name ?? specifier.imported.value) : 'default',
  }
}

function bindingOf(variable: Variable | null): Binding {
  if (!variable || variable.defs.length === 0) return { kind: 'global' }
  if (variable.defs[0].type === 'ImportBinding') return { kind: 'import', ...importOf(variable) }

  const atModule = isModuleLevel(variable.scope)
  const changing: Binding = atModule ? { kind: 'changing' } : { kind: 'around' }
  const assigned = (): boolean => variable.references.some(r => r.isWrite() && !r.init)
  // overloads and merged declarations have several definitions: the one with a body counts
  const def = variable.defs.find(d => d.node.type === 'FunctionDeclaration') ?? variable.defs[0]

  if (def.type === 'FunctionName') {
    if (assigned()) return changing
    if (def.node.body) return { kind: 'function', node: def.node }
  }
  if (def.type === 'Variable') {
    const kind = (def.parent as Node).kind
    if (kind !== 'const') return changing
    const init = def.node.id.type === 'Identifier' && def.node.init ? unwrap(def.node.init) : undefined
    if (init && isFunction(init)) return { kind: 'function', node: init }
    if (!atModule) return { kind: 'around' }
    return { kind: 'constant', content: init ? contentOf(def.node.init) : 'unknown', variable }
  }
  if (!atModule) return { kind: 'around' }
  if (def.type === 'ClassName' && assigned()) return changing
  // a class, an enum, a namespace
  return { kind: 'constant', content: 'literal' }
}

function referencesOf(scope: Scope, into: Reference[] = []): Reference[] {
  into.push(...scope.references)
  for (const child of scope.childScopes) referencesOf(child, into)
  return into
}

export function analyse(sourceCode: SourceCode, collected: Collected, options: Options): Report[] {
  const reports: Report[] = []
  const allowed = new Set(options.allowGlobals ?? [])
  const verified = options.verified ?? {}
  /** each judged function, with the word of the chain that led there first */
  const judged = new Map<Node, string>()
  const entries: Entries = findEntries(sourceCode, collected.imports)

  const pure = (node: Node, messageId: PureId, word: string, name: string, line = ''): void => {
    reports.push({ rule: 'pure', node, messageId, data: { word, name, line } })
  }
  const unverified = (node: Node, messageId: UnverifiedId, word: string, name: string, source = ''): void => {
    reports.push({ rule: 'unverified', node, messageId, data: { word, name, source } })
  }
  const isVerified = (source: string, ...names: string[]): boolean =>
    Object.prototype.hasOwnProperty.call(verified, source) && names.some(n => verified[source].includes(n))

  function judge(fn: Node, word: string): void {
    if (judged.has(fn)) return
    judged.set(fn, word)
    const scope = sourceCode.getScope(fn)
    const references = referencesOf(scope).sort((a, b) => a.identifier.range[0] - b.identifier.range[0])
    for (const reference of references) read(reference, scope, fn, word)
  }

  function isLocal(variable: Variable, scope: Scope, fn: Node): boolean {
    // the name of a named function expression stands in a scope of its own, around the function
    if (variable.scope.type === 'function-expression-name' && variable.scope.block === fn) return true
    return isWithin(variable.scope, scope)
  }

  function read(reference: Reference, scope: Scope, fn: Node, word: string): void {
    const identifier = reference.identifier
    if (reference.isValueReference === false || inTypeQuery(identifier)) return
    const variable = reference.resolved
    if (variable && variable.defs.length && isLocal(variable, scope, fn)) return
    // `arguments` and the like
    const implicit = !!variable && !variable.defs.length && variable.scope.type === 'function'
    if (variable && implicit && isLocal(variable, scope, fn)) return
    const name: string = identifier.name

    if (reference.isWrite() || writesMember(identifier) || isAssignTarget(identifier))
      return pure(identifier, 'outer-write', word, name)
    if (implicit && name === 'arguments') return pure(identifier, 'outer-variable', word, name)

    const binding = bindingOf(variable)
    switch (binding.kind) {
      case 'global':
        return readGlobal(identifier, word)
      case 'import':
        if (variable && entries.variables.has(variable)) return
        return readImport(identifier, binding.source, binding.imported, word)
      case 'function': {
        judge(binding.node, word)
        const { names, last } = accessPath(identifier)
        if (names.length && isCallee(last) && !['call', 'apply', 'bind'].includes(names[0] ?? ''))
          unverified(identifier, 'const-member', word, sourceCode.getText(last))
        return
      }
      case 'changing':
        return pure(identifier, 'module-variable', word, name)
      case 'around':
        return pure(identifier, 'outer-variable', word, name)
      case 'constant':
        return readConstant(identifier, binding.content, binding.variable, word)
    }
  }

  function readConstant(identifier: Node, content: Content, variable: Variable | undefined, word: string): void {
    const written = variable && firstWrite(variable)
    if (written) {
      const { line } = sourceCode.getLocFromIndex(written.range[0])
      return pure(identifier, 'written-content', word, identifier.name, String(line))
    }
    const { names, last } = accessPath(identifier)
    // a method called, the binding itself called or constructed, or a use that needs to know an unknown content
    if (isCallee(last) || (content === 'unknown' && (names.length > 0 || !isPlainUse(last))))
      unverified(identifier, 'const-member', word, sourceCode.getText(last))
  }

  /** An import, or a member of it, as the messages and `verified` name it. */
  function importName(identifier: Node, imported: string, names: (string | undefined)[]): [string, string[]] {
    const own: string = identifier.name
    // a member of a namespace or of a default import is named by itself; a named import by its own name
    const byMember = names.length > 0 && (imported === 'default' || isNamespace(identifier))
    if (!byMember) return [own, imported === 'default' ? ['default', own] : [imported]]
    const shown = names.map(n => n ?? '[…]').join('.')
    return [shown, [shown]]
  }

  function readImport(identifier: Node, source: string, imported: string, word: string): void {
    const { names, last } = accessPath(identifier)
    if (!isCallee(last) && !isHandedOver(last)) return
    const [shown, known] = importName(identifier, imported, names)
    if (!isVerified(source, ...known)) unverified(identifier, 'imported-call', word, shown, source)
  }

  /** The first argument of a method that calls what it is given. */
  function isHandedOver(value: Node): boolean {
    const call = value.parent as Node
    if (call.type !== 'CallExpression' || call.arguments[0] !== value) return false
    const callee = unwrap(call.callee)
    return callee.type === 'MemberExpression' && CALLS_ITS_ARGUMENT.has(memberName(callee) ?? '')
  }

  function isNamespace(identifier: Node): boolean {
    return findVariable(sourceCode, identifier)?.defs[0]?.node.type === 'ImportNamespaceSpecifier'
  }

  function readGlobal(identifier: Node, word: string): void {
    const name: string = identifier.name
    const value = outermost(identifier)
    const parent = value.parent as Node
    const member = isMemberOf(value) ? memberName(parent) : undefined
    const called = isCallee(value)

    if (name === 'eval') return pure(identifier, 'dynamic', word, name)
    if (name === 'Function' && called) return pure(identifier, 'dynamic', word, name)
    if (name === 'Math') {
      const taken: Node[] | undefined =
        parent.type === 'VariableDeclarator' && parent.id.type === 'ObjectPattern' ? parent.id.properties : undefined
      if (member === 'random' || taken?.some(p => (p.key?.name ?? p.key?.value) === 'random' || p.type === 'RestElement'))
        return pure(identifier, 'random', word, 'Math.random')
      // judged by its use: a member written in place or taken by name, else `Math.random` is out of sight
      if (member !== undefined || taken?.every(p => !p.computed)) return
      if (!allowed.has(name)) pure(identifier, 'global', word, name)
      return
    }
    if (name === 'crypto' && (member === 'getRandomValues' || member === 'randomUUID'))
      return pure(identifier, 'random', word, `crypto.${member}`)
    if (name === 'performance' && member === 'now') return pure(identifier, 'clock', word, 'performance.now()')
    if (name === 'Date') {
      if (parent.type === 'NewExpression' && called) {
        // a spread may hold nothing
        if (parent.arguments.length === 0 || parent.arguments[0].type === 'SpreadElement')
          pure(identifier, 'clock', word, 'new Date()')
        return
      }
      if (called) return pure(identifier, 'clock', word, parent.arguments?.length ? 'Date(…)' : 'Date()')
      if (member === 'now') return pure(identifier, 'clock', word, 'Date.now()')
      if (member === 'parse' || member === 'UTC') return
      if (parent.type === 'BinaryExpression' && parent.operator === 'instanceof' && parent.right === value) return
    } else if (GLOBALS.has(name)) return
    if (!allowed.has(name)) pure(identifier, 'global', word, name)
  }

  /** The argument of a word: the function it names is judged; if it cannot be found, this is told. */
  function give(argument: Node, word: string, orderKey = false): void {
    if (orderKey && writtenText(argument) !== undefined) return
    const value = unwrap(argument)
    const unknown = (): void => {
      if (orderKey) unverified(argument, 'unknown-order-key', word, sourceCode.getText(argument))
      else pure(argument, 'which-function', word, sourceCode.getText(argument))
    }
    if (isFunction(value)) return judge(value, word)

    if (value.type === 'MemberExpression') {
      let root = value
      while (root.type === 'MemberExpression') root = unwrap(root.object)
      const variable = root.type === 'Identifier' ? findVariable(sourceCode, root) : null
      const binding = variable ? bindingOf(variable) : undefined
      if (binding?.kind !== 'import') return unknown()
      const [shown, known] = importName(root, binding.imported, accessPath(root).names)
      if (!isVerified(binding.source, ...known)) unverified(argument, 'imported-word', word, shown, binding.source)
      return
    }
    if (value.type !== 'Identifier') return unknown()

    const variable = findVariable(sourceCode, value)
    const binding = bindingOf(variable)
    switch (binding.kind) {
      case 'function':
        return judge(binding.node, word)
      case 'import':
        if (!isVerified(binding.source, binding.imported, value.name))
          unverified(argument, 'imported-word', word, value.name, binding.source)
        return
      case 'global':
        if (value.name === 'undefined') return
        if (orderKey) return unknown()
        if (value.name === 'Date') return pure(argument, 'clock', word, 'Date()')
        if (value.name === 'eval' || value.name === 'Function') return pure(argument, 'dynamic', word, value.name)
        if (!GLOBALS.has(value.name) && !allowed.has(value.name)) pure(argument, 'global', word, value.name)
        return
      case 'changing':
        return pure(argument, 'module-variable', word, value.name)
      default:
        return unknown()
    }
  }

  /** The functions given to `g.sum` in the aggregates of a `groupBy` (`LN2`). */
  function sums(aggregates: Node, word: string): void {
    const value = unwrap(aggregates)
    let fn: Node | undefined = isFunction(value) ? value : undefined
    if (!fn && value.type === 'Identifier') {
      const binding = bindingOf(findVariable(sourceCode, value))
      if (binding.kind === 'function') fn = binding.node
      else if (binding.kind === 'import') {
        if (!isVerified(binding.source, binding.imported, value.name))
          unverified(aggregates, 'imported-word', word, value.name, binding.source)
        return
      }
    }
    if (!fn) return pure(aggregates, 'which-function', word, sourceCode.getText(aggregates))

    const first: Node | undefined = fn.params[0]
    if (!first) return
    const variables = sourceCode.getDeclaredVariables(fn)
    const named = (name: string): Variable | undefined =>
      variables.find(v => v.name === name && v.defs[0]?.type === 'Parameter')
    const given = (call: Node): void => {
      if (call.arguments[0]) give(call.arguments[0], word)
    }
    const missed = (node: Node): void => pure(node, 'which-function', word, sourceCode.getText(node))

    /** `g`: each use must be a member of it, so that every function given to `g.sum` is read. */
    const whole = (name: string): void => {
      for (const { identifier } of named(name)?.references ?? []) {
        const object = outermost(identifier)
        if (!isMemberOf(object)) {
          missed(identifier)
          continue
        }
        const access = object.parent as Node
        if (memberName(access) !== WORDS.sum) continue
        const used = outermost(access)
        if (isCallee(used)) given(used.parent as Node)
        else missed(access)
      }
    }
    /** `sum`, destructured: each use must be a call. */
    const sum = (name: string): void => {
      for (const { identifier } of named(name)?.references ?? []) {
        const used = outermost(identifier)
        if (isCallee(used)) given(used.parent as Node)
        else missed(identifier)
      }
    }

    if (first.type === 'Identifier') whole(first.name)
    else if (first.type === 'ObjectPattern') {
      for (const property of first.properties as Node[]) {
        if (property.type === 'RestElement') whole(property.argument.name)
        // a computed key, or a `sum` with a default or taken apart: the rule cannot read which functions it is given
        else if (property.computed) missed(property)
        else if ((property.key.name ?? property.key.value) === WORDS.sum) {
          if (property.value.type === 'Identifier') sum(property.value.name)
          else missed(property)
        }
      }
    } else missed(first)
  }

  function walk(chain: Chain): void {
    for (const { name, args, label } of chain.words) {
      switch (name) {
        case WORDS.where:
        case WORDS.map:
        case WORDS.sum:
          if (args[0]) give(args[0], label)
          break
        case WORDS.orderBy:
          if (args[0]) give(args[0], label, true)
          break
        case WORDS.groupBy:
          if (args[0]) give(args[0], label)
          if (args[1]) sums(args[1], label)
          break
        case WORDS.join:
          if (args[2]) give(args[2], label)
          // the fourth is `by` (VIEWS-JOIN, JK10); `undefined` written in place gives nothing to judge
          if (args[3]) give(args[3], label)
          break
      }
    }
  }

  for (const chain of entries.chains) {
    walk(chain)
    if (escapes(chain, sourceCode)) unverified(chain.start, 'chain-escapes', '', sourceCode.getText(chain.start))
  }
  for (const node of entries.renamed) unverified(node, 'entry-renamed', '', sourceCode.getText(node))
  for (const node of collected.loads) {
    const argument: Node | undefined = node.type === 'ImportExpression' ? node.source : node.arguments[0]
    const source = argument && writtenText(argument)
    if (source === undefined || !MODULES.includes(source)) continue
    // a `require` of its own is not the loader
    if (node.type === 'CallExpression' && findVariable(sourceCode, node.callee)?.defs.length) continue
    unverified(node, 'entry-not-imported', '', sourceCode.getText(node), source)
  }
  for (const { node, key } of sameKeyChains(sourceCode, entries.chains)) pure(node, 'same-key-chains', '', key)

  // the functions tagged `@viewFunction`, judged where they are declared (`LN2`)
  if (sourceCode.getAllComments().some(isTag))
    for (const fn of collected.functions) if (isTagged(sourceCode, fn)) judge(fn, nameOf(fn))

  for (const node of collected.thises) {
    for (let around = node.parent; around; around = around.parent) {
      const word = judged.get(around)
      if (word !== undefined) {
        pure(node, 'this', word, 'this')
        break
      }
      // a function of its own, a field of a class: their `this` is theirs
      if (around.type.startsWith('Function') || around.type === 'PropertyDefinition') break
    }
  }
  return reports
}

function isTag(comment: { type: string; value: string }): boolean {
  return comment.type === 'Block' && comment.value.startsWith('*') && /@viewFunction\b/.test(comment.value)
}

/** The statement or the member that declares the function: the JSDoc stands before it. */
function declarationOf(fn: Node): Node {
  let node = fn
  const parent = node.parent
  if (parent?.type === 'VariableDeclarator') node = parent.parent as Node
  else if (parent && ['Property', 'MethodDefinition', 'PropertyDefinition'].includes(parent.type)) node = parent
  const around = node.parent
  return around && around.type.startsWith('Export') ? around : node
}

function isTagged(sourceCode: SourceCode, fn: Node): boolean {
  return sourceCode.getCommentsBefore(declarationOf(fn)).some(isTag)
}

function nameOf(fn: Node): string {
  return fn.id?.name ?? fn.parent?.id?.name ?? fn.parent?.key?.name ?? 'a tagged function'
}
