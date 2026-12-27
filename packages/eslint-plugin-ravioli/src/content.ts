// What a binding of the file holds, how it is read and where it is written (`VIEWS-LINT.md`, `LN3`, `LN4`).
import { Node, Variable, isCallee, isFunction, isMemberOf, memberName, outermost, unwrap } from './ast'

/**
 * `plain`: no object, every use is free. `literal`: written in place, read and used whole freely.
 * `unknown`: free only where it can only be a plain value.
 */
export type Content = 'plain' | 'literal' | 'unknown'

/** The calls whose result holds no object, besides the members of `Math`. */
const PLAIN_CALLS = new Set(['Number', 'String', 'Boolean', 'BigInt', 'parseInt', 'parseFloat'])

/** The methods that write the content of what they are called on (`written-content`). */
const WRITERS = new Set([
  'push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear',
]) // prettier-ignore

function isPlain(node: Node): boolean {
  const value = unwrap(node)
  switch (value.type) {
    // a regex can change (`lastIndex`)
    case 'Literal':
      return !value.regex
    case 'Identifier':
      return value.name === 'undefined'
    case 'TemplateLiteral':
    case 'UnaryExpression':
    case 'BinaryExpression':
      return true
    case 'LogicalExpression':
      return isPlain(value.left) && isPlain(value.right)
    case 'ConditionalExpression':
      return isPlain(value.consequent) && isPlain(value.alternate)
    case 'CallExpression': {
      const callee = unwrap(value.callee)
      if (callee.type === 'Identifier') return PLAIN_CALLS.has(callee.name)
      return callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'Math'
    }
    default:
      return false
  }
}

/** The kind of a `const`, by its initialiser. */
export function contentOf(init: Node): Content {
  const type = unwrap(init).type
  if (type === 'ObjectExpression' || type === 'ArrayExpression') return 'literal'
  return isPlain(init) ? 'plain' : 'unknown'
}

/** True when the value, used here, can only be a plain value: an operand, a part of a template, a condition. */
export function isPlainUse(node: Node): boolean {
  let value = outermost(node)
  for (;;) {
    const parent = value.parent
    if (!parent) return false
    switch (parent.type) {
      case 'UnaryExpression':
      case 'ExpressionStatement':
        return true
      case 'BinaryExpression':
        // `k in table` reads the keys of the table
        return !(parent.operator === 'in' && parent.right === value)
      case 'TemplateLiteral':
        return parent.parent?.type !== 'TaggedTemplateExpression'
      case 'IfStatement':
      case 'WhileStatement':
      case 'DoWhileStatement':
      case 'ForStatement':
        return parent.test === value
      case 'AssignmentExpression':
        // `n += MAX` is an operand; `=` and `||=` hand the value on
        return parent.right === value && !['=', '||=', '&&=', '??='].includes(parent.operator)
      case 'ConditionalExpression':
        if (parent.test === value) return true
        break
      case 'LogicalExpression':
        if (parent.operator === '&&' && parent.left === value) return true
        break
      case 'SequenceExpression':
        if (parent.expressions[parent.expressions.length - 1] !== value) return true
        break
      default:
        return false
    }
    // the value is handed on: it is judged where the result goes
    value = outermost(parent)
  }
}

/** The members read from a name: `_.fp.map` gives `['fp', 'map']`, and `last` is the whole expression. */
export function accessPath(identifier: Node): { names: (string | undefined)[]; last: Node } {
  const names: (string | undefined)[] = []
  let last = outermost(identifier)
  while (isMemberOf(last)) {
    names.push(memberName(last.parent as Node))
    last = outermost(last.parent as Node)
  }
  return { names, last }
}

/** `counter.n++`, `delete cache[k]`, `[o.a] = x`: a write through a member of the name. */
export function writesMember(identifier: Node): boolean {
  let value = outermost(identifier)
  if (!isMemberOf(value)) return false
  while (isMemberOf(value)) value = outermost(value.parent as Node)
  const parent = value.parent as Node
  switch (parent.type) {
    case 'AssignmentExpression':
    case 'AssignmentPattern':
    case 'ForOfStatement':
    case 'ForInStatement':
      return parent.left === value
    case 'UpdateExpression':
    case 'ArrayPattern':
    case 'RestElement':
      return true
    case 'UnaryExpression':
      return parent.operator === 'delete'
    case 'Property':
      return parent.value === value && parent.parent?.type === 'ObjectPattern'
    default:
      return false
  }
}

/** The name, or a member of it, given first to `Object.assign`. */
export function isAssignTarget(identifier: Node): boolean {
  const { last } = accessPath(identifier)
  const call = last.parent as Node
  if (call.type !== 'CallExpression' || call.arguments[0] !== last) return false
  const callee = unwrap(call.callee)
  return callee.type === 'MemberExpression' && callee.object.name === 'Object' && memberName(callee) === 'assign'
}

function isInFunction(node: Node): boolean {
  for (let around = node.parent; around; around = around.parent) if (isFunction(around)) return true
  return false
}

/** The first place where a function of the file writes the content of the binding. */
export function firstWrite(variable: Variable): Node | undefined {
  return variable.references
    .map(reference => reference.identifier)
    .filter(identifier => {
      if (!isInFunction(identifier)) return false
      if (writesMember(identifier) || isAssignTarget(identifier)) return true
      const { names, last } = accessPath(identifier)
      return names.length > 0 && isCallee(last) && WRITERS.has(names[names.length - 1] ?? '')
    })
    .sort((a, b) => a.range[0] - b.range[0])[0]
}
