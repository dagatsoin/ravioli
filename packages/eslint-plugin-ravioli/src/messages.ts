// The messages (`LN8`): three sentences, for the agent that reviews. The ids are stable (`LN4`, `LN11`).

const ROW = 'A row is computed again only when its own item changes, so '
const STALE = 'rows will go stale with no error. '
const TRUST =
  'Read it once; if it only uses its arguments, add it to `verified` in the ESLint configuration, or tag its ' +
  'declaration `@viewFunction`.'

export const PURE_MESSAGES = {
  'outer-variable':
    '`{{word}}` reads `{{name}}`, a variable of the function around it. ' +
    ROW +
    'this list will keep showing rows chosen with an old value of `{{name}}`. Pass the value with `.with({ … })` ' +
    'and read it from the second argument; if it is an object of another collection, use `.join(…)`.',
  'outer-write':
    '`{{word}}` writes `{{name}}`, which the function did not declare itself. A view function runs only for the ' +
    'items that changed, so what it writes will be wrong on the screen. A view function writes nothing: compute ' +
    'the value in an action and store it in the model.',
  'written-content':
    '`{{word}}` reads `{{name}}`, whose content this file writes at line {{line}}. ' +
    ROW +
    'this list will keep showing rows made with the old content of `{{name}}`. Keep that content in the model, or ' +
    'pass what you read with `.with({ … })`.',
  'module-variable':
    '`{{word}}` reads `{{name}}`, a binding of the file that can change. ' +
    ROW +
    'this list will keep showing rows made with an old value of `{{name}}`. Declare it `const`, or pass its value ' +
    'with `.with({ … })`.',
  clock:
    '`{{word}}` reads the clock (`{{name}}`). ' +
    ROW +
    'the time shown will be the time of that change, not the present one. Pass the time with `.with({ now })`.',
  random:
    '`{{word}}` draws a random value (`{{name}}`). ' +
    ROW +
    'the value shown will change at moments nobody chose. Draw the value in an action and store it in the model.',
  global:
    '`{{word}}` reads `{{name}}`, a global. ' +
    ROW +
    'this list may keep showing rows made with an old value of `{{name}}`. Pass what you read with `.with({ … })`, ' +
    'or add the global to `allowGlobals` if it never changes.',
  this:
    '`{{word}}` reads `this`. ' +
    ROW +
    'what `this` holds can change and the screen will not show it. A view function has no `this`: pass the value ' +
    'with `.with({ … })`.',
  dynamic:
    '`{{word}}` runs a text as code (`{{name}}`). This rule cannot read that text, so ' +
    STALE +
    'Write the function in place.',
  'which-function':
    '`{{word}}` is given `{{name}}`, which is not a function written here. What it reads is not known, so ' +
    STALE +
    'Write the function in place, or name a function declared with `const` or `function`: the rule cannot tell ' +
    'which function this is.',
  'same-key-chains':
    '`{{name}}` is given two view chains of the same shape and of different texts. The screen will keep showing ' +
    'the rows made by the first one. The engine takes these two for one view and keeps the functions of the first: ' +
    'pass the condition with `.with({ … })` and write one chain.',
}

export const UNVERIFIED_MESSAGES = {
  'imported-call':
    'Not verifiable: `{{word}}` calls `{{name}}`, imported from `{{source}}`, which this rule cannot read. If ' +
    '`{{name}}` uses anything but its arguments, ' +
    STALE +
    TRUST,
  'imported-word':
    'Not verifiable: `{{word}}` is given `{{name}}`, imported from `{{source}}`, which this rule cannot read. If ' +
    '`{{name}}` uses anything but its arguments, ' +
    STALE +
    TRUST,
  'const-member':
    'Not verifiable: `{{word}}` uses `{{name}}`, from a binding of the file whose content this rule cannot know. ' +
    'If it reads anything that changes, ' +
    STALE +
    'Read it once; if it cannot change, silence this line with the comment of ESLint and give the reason.',
  'unknown-order-key':
    'Not verifiable: `{{word}}` orders by `{{name}}`, which may be a field name or a function nobody read. If it ' +
    'is a function that uses anything but its arguments, the order will go stale with no error. Write the field ' +
    'name or the function in place.',
  'chain-escapes':
    'Not verifiable: the chain started by `{{name}}` does not end in the expression where it starts. What is ' +
    'added to it elsewhere is not read by this rule, so ' +
    STALE +
    'Write the chain in one expression.',
  'entry-renamed':
    'Not verifiable: the entry is named without being called, as `{{name}}`. A chain started under another name ' +
    'is not read by this rule, so ' +
    STALE +
    'Call `view` directly.',
  'entry-not-imported':
    'Not verifiable: `{{name}}` loads the views without an `import` declaration. The chains made from it are not ' +
    'read by this rule, so ' +
    STALE +
    "Write `import { view } from '{{source}}'`; in a file that cannot, have each view function read by a reviewer.",
}

export type PureId = keyof typeof PURE_MESSAGES
export type UnverifiedId = keyof typeof UNVERIFIED_MESSAGES
