/**
 * Control states and exclusions (parity rows 62 to 67; oracle: 1.9 `controlState.ts` and `excludes.ts`, messages kept).
 * PROVISIONAL (test author's reading, spec silent): the argument of a predicate is `{ data, previousControlStates,
 * acceptedMutations }` (1.9 names); every error is a `CrafterError` with Ravioli's own codes (`errors.ts`).
 */
import { RavioliCode, ravioliError } from './errors'

/** The argument of a control state predicate (1.9 names kept; one place to rename). */
export interface PredicateArgs<Data, CS extends string, Mut> {
  readonly data: Data
  readonly previousControlStates: ReadonlyArray<CS>
  readonly acceptedMutations: ReadonlyArray<Mut>
}

/** A function, the name of a control state (an alias), or a tree: `previous`, `not`, `and`, `or` (1.9). */
export type PredicateTree<CS extends string, Fn> =
  | Fn
  | CS
  | { previous: CS }
  | { not: PredicateTree<CS, Fn> }
  | { and: ReadonlyArray<PredicateTree<CS, Fn>> }
  | { or: ReadonlyArray<PredicateTree<CS, Fn>> }

export type ControlStateEntry = readonly [string, unknown]

/** What the evaluation reads: the model, the control states of the step before, the mutations accepted. */
export interface Evaluation {
  data: unknown
  previous: ReadonlyArray<string>
  accepted: ReadonlyArray<unknown>
}

const describe = (value: unknown): string =>
  value === null ? 'null' : Array.isArray(value) ? 'an array' : typeof value

const invalid = (message: string): never => {
  throw ravioliError(RavioliCode.invalidDeclaration, message)
}

/** Everything that does not depend on the model data: an unknown name, a cycle, a malformed shape. Runs at `create`. */
export function validateControlStates(entries: ReadonlyArray<ControlStateEntry>): void {
  const names = entries.map(([name]) => name)
  const acyclic: string[] = []

  const validateNode = (node: any, name: string): void => {
    if (typeof node === 'function') return // opaque: checked when it runs
    if (typeof node === 'string') {
      if (names.indexOf(node) === -1) invalid(`The control state ${name} refers to ${node}, which is not a control state.`)
      return
    }
    if (node === null || typeof node !== 'object') invalid(`The control state ${name} has a malformed predicate: ${describe(node)}.`)
    const keys = Object.keys(node)
    if (keys.length !== 1) {
      invalid(`The control state ${name} has a malformed predicate: expected one of previous, not, and, or, got ${keys.length ? keys.join(', ') : 'nothing'}.`)
    }
    const key = keys[0]
    if (key === 'previous') {
      if (typeof node.previous !== 'string') {
        invalid(`The control state ${name} expects a control state name in previous, got ${describe(node.previous)}.`)
      }
      if (names.indexOf(node.previous) === -1) invalid(`The control state ${name} refers to ${node.previous}, which is not a control state.`)
      return
    }
    if (key === 'not') {
      if (node.not === undefined) invalid(`The control state ${name} has an empty not.`)
      validateNode(node.not, name)
      return
    }
    if (key === 'and' || key === 'or') {
      if (!Array.isArray(node[key])) invalid(`The control state ${name} expects an array in ${key}, got ${describe(node[key])}.`)
      if (node[key].length === 0) invalid(`The control state ${name} has an empty ${key}.`)
      node[key].forEach((member: unknown) => validateNode(member, name))
      return
    }
    invalid(`The control state ${name} has an unknown predicate key: ${key}.`)
  }

  const validateCycle = (name: string, path: string[]): void => {
    if (path.indexOf(name) > -1) invalid(`The control states are in a cycle: ${path.concat(name).join(' -> ')}.`)
    if (acyclic.indexOf(name) > -1) return
    const entry = entries.find(([id]) => id === name)
    if (entry !== undefined) references(entry[1]).forEach(referred => validateCycle(referred, path.concat(name)))
    acyclic.push(name)
  }

  entries.forEach(([name, predicate]) => validateNode(predicate, name))
  entries.forEach(([name]) => validateCycle(name, []))
}

/** The control states a predicate has to evaluate to answer (a `previous` leaf reads the step before: not one). */
function references(node: any): string[] {
  if (typeof node === 'string') return [node]
  if (node === null || typeof node !== 'object') return []
  if ('not' in node) return references(node.not)
  if ('and' in node || 'or' in node) {
    const members: unknown[] = 'and' in node ? node.and : node.or
    return members.reduce<string[]>((all, member) => all.concat(references(member)), [])
  }
  return []
}

/** The control states that are true: the entries in the order they were declared. */
export function evaluateControlStates(entries: ReadonlyArray<ControlStateEntry>, ev: Evaluation): string[] {
  const run = (predicate: any, name: string): boolean => {
    if (typeof predicate === 'function') return runFunction(predicate, name)
    if (typeof predicate === 'string') return run(find(predicate, name), predicate)
    if (predicate !== null && typeof predicate === 'object') {
      if ('previous' in predicate) return ev.previous.indexOf(predicate.previous) > -1
      if ('not' in predicate) return !run(predicate.not, name)
      if ('and' in predicate) return predicate.and.every((m: unknown) => run(m, name))
      if ('or' in predicate) return predicate.or.some((m: unknown) => run(m, name))
    }
    return invalid(`The control state ${name} has a malformed predicate: ${describe(predicate)}.`)
  }
  const runFunction = (predicate: Function, name: string): boolean => {
    let result: unknown
    try {
      result = predicate({ data: ev.data, previousControlStates: ev.previous, acceptedMutations: ev.accepted })
    } catch (error) {
      throw ravioliError(
        RavioliCode.controlStateFailed,
        `The predicate of the control state ${name} threw: ${error instanceof Error ? error.message : String(error)}`,
        error,
      )
    }
    if (typeof result !== 'boolean') {
      throw ravioliError(RavioliCode.controlStateFailed, `The predicate of the control state ${name} returned ${describe(result)} instead of a boolean.`)
    }
    return result
  }
  const find = (name: string, from: string): unknown => {
    const entry = entries.find(([id]) => id === name)
    if (entry === undefined) return invalid(`The control state ${from} refers to ${name}, which is not a control state.`)
    return entry[1]
  }
  return entries.filter(([name, predicate]) => run(predicate, name)).map(([name]) => name)
}

// ---- exclusions -------------------------------------------------------------------------------------------------------

/** Two control states at least, all known, none twice, none that implies another through its tree. Runs at `create`. */
export function validateExclusions(entries: ReadonlyArray<ControlStateEntry>, exclusions: ReadonlyArray<ReadonlyArray<string>>): void {
  const names = entries.map(([name]) => name)
  exclusions.forEach(exclusion => {
    if (!Array.isArray(exclusion) || exclusion.length < 2) {
      invalid(`An exclusion needs two control states at least, got ${Array.isArray(exclusion) ? exclusion.length : typeof exclusion}.`)
    }
    exclusion.forEach((name, at) => {
      if (names.indexOf(name) === -1) invalid(`The exclusion of ${exclusion.join(', ')} refers to ${name}, which is not a control state.`)
      if (exclusion.indexOf(name) !== at) {
        invalid(`The exclusion of ${exclusion.join(', ')} names ${name} twice: a control state can not be excluded with itself.`)
      }
    })
    for (let i = 0; i < exclusion.length; i++) {
      for (let j = i + 1; j < exclusion.length; j++) {
        const one = exclusion[i]
        const other = exclusion[j]
        if (implied(one, entries).indexOf(other) > -1) {
          invalid(`${one} and ${other} are declared exclusive, but ${one} implies ${other}: ${one} could never be true.`)
        }
        if (implied(other, entries).indexOf(one) > -1) {
          invalid(`${one} and ${other} are declared exclusive, but ${other} implies ${one}: ${other} could never be true.`)
        }
      }
    }
  })
}

/** The first excluded pair that is true together in these control states. */
export function findViolation(states: ReadonlyArray<string>, exclusions: ReadonlyArray<ReadonlyArray<string>>): [string, string] | undefined {
  for (const exclusion of exclusions) {
    const active = exclusion.filter(name => states.indexOf(name) > -1)
    if (active.length > 1) return [active[0], active[1]]
  }
  return undefined
}

export function violation(pair: [string, string], where: string): Error {
  return ravioliError(RavioliCode.exclusionViolated, `Excluded control states ${pair[0]} and ${pair[1]} are both true ${where}.`)
}

/** What must be true when this control state is, as far as its tree says; a function, a `not` and a `previous` imply nothing. */
function implied(name: string, entries: ReadonlyArray<ControlStateEntry>): string[] {
  const entry = entries.find(([id]) => id === name)
  return entry === undefined ? [] : impliedBy(entry[1], entries)
}

function impliedBy(node: any, entries: ReadonlyArray<ControlStateEntry>): string[] {
  if (typeof node === 'string') return unique([node].concat(implied(node, entries)))
  if (node === null || typeof node !== 'object') return []
  if ('and' in node) return unique((node.and as unknown[]).reduce<string[]>((list, m) => list.concat(impliedBy(m, entries)), []))
  if ('or' in node) {
    const lists: string[][] = (node.or as unknown[]).map(m => impliedBy(m, entries))
    return lists.reduce((common, list) => common.filter(name => list.indexOf(name) > -1))
  }
  return []
}

const unique = <T>(list: T[]): T[] => list.filter((item, at) => list.indexOf(item) === at)
