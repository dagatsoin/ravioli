// The few shapes of the syntax tree and of the scopes that the rules read. No type package of ESLint is used.

export interface Node {
  type: string
  parent?: Node | null
  range: [number, number]
  [key: string]: any
}

export interface Scope {
  type: string
  block: Node
  upper: Scope | null
  childScopes: Scope[]
  references: Reference[]
  set: Map<string, Variable>
}

export interface Variable {
  name: string
  scope: Scope
  defs: Definition[]
  references: Reference[]
}

export interface Definition {
  type: string
  name: Node
  node: Node
  parent: Node | null
}

export interface Reference {
  identifier: Node
  resolved: Variable | null
  init?: boolean
  isWrite(): boolean
  /** absent with a parser that knows no types */
  isValueReference?: boolean
}

/** `typeof x` and `typeof x.sub` written as a type: no value is read. */
export function inTypeQuery(identifier: Node): boolean {
  let node = identifier
  while (node.parent?.type === 'TSQualifiedName') node = node.parent
  return node.parent?.type === 'TSTypeQuery'
}

export interface SourceCode {
  ast: Node
  getScope(node: Node): Scope
  getDeclaredVariables(node: Node): Variable[]
  getText(node: Node): string
  getLocFromIndex(index: number): { line: number; column: number }
  getTokens(node: Node): { value: string }[]
  getAllComments(): { type: string; value: string }[]
  getCommentsBefore(node: Node): { type: string; value: string }[]
}

// Syntax that changes nothing of the value it holds.
const WRAPPERS = new Set([
  'TSAsExpression',
  'TSSatisfiesExpression',
  'TSNonNullExpression',
  'TSTypeAssertion',
  'TSInstantiationExpression',
  'ChainExpression',
])

export function unwrap(node: Node): Node {
  while (WRAPPERS.has(node.type)) node = node.expression
  return node
}

/** The outermost wrapper of the value of `node`: its parent is what really uses the value. */
export function outermost(node: Node): Node {
  while (node.parent && WRAPPERS.has(node.parent.type)) node = node.parent
  return node
}

export function isFunction(node: Node): boolean {
  return (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  )
}

export function isMemberOf(node: Node): boolean {
  const parent = node.parent
  return !!parent && parent.type === 'MemberExpression' && parent.object === node
}

/** The name of the member read by a `MemberExpression`, when it is written in the text. */
export function memberName(member: Node): string | undefined {
  if (!member.computed) return member.property.name
  const property = unwrap(member.property)
  return property.type === 'Literal' && typeof property.value === 'string' ? property.value : undefined
}

export function isCallee(node: Node): boolean {
  const parent = node.parent
  if (!parent) return false
  if (parent.type === 'CallExpression' || parent.type === 'NewExpression') return parent.callee === node
  return parent.type === 'TaggedTemplateExpression' && parent.tag === node
}

/** A text written in place, or `undefined`. */
export function writtenText(node: Node): string | undefined {
  const value = unwrap(node)
  if (value.type === 'Literal' && typeof value.value === 'string') return value.value
  if (value.type === 'TemplateLiteral' && value.expressions.length === 0) return value.quasis[0].value.cooked
  return undefined
}

/** True when `scope` is `root` or stands inside it. */
export function isWithin(scope: Scope, root: Scope): boolean {
  for (let s: Scope | null = scope; s; s = s.upper) if (s === root) return true
  return false
}

export function findVariable(sourceCode: SourceCode, identifier: Node): Variable | null {
  for (let s: Scope | null = sourceCode.getScope(identifier); s; s = s.upper) {
    const variable = s.set.get(identifier.name)
    if (variable) return variable
  }
  return null
}
