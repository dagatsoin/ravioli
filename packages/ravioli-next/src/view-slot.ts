/**
 * The slot of the views (spec/VIEWS-ENTRY.md, VE4). The main entry loads nothing of the projections: what needs them is in
 * `view-engine.ts`, which the views entry `views.ts` puts here when it is loaded. Here stands only what is free of them.
 */
import { CrafterError } from '@warfog/crafter'
import { RavioliCode, ravioliError } from './errors'
import type { ViewEngine } from './view-engine'

/** The engine of the views; empty until the views entry is loaded. Read at each use (VE5). */
export let engine: ViewEngine | undefined

/** VE4: filling it again changes nothing. */
export function fill(given: ViewEngine): void {
  if (engine === undefined) engine = given
}

/** What the queued write of a landing that waits throws: Crafter undoes it and hands it to the owner's `onError` (DV25). */
export const LAND: object = Object.freeze({ landingWaits: true })

export const segment = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1')

export const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** The pointer of the first value that passes `test`, at or below `value` (plain objects, arrays, `Map`, `Set`). */
export function pointerOf(value: unknown, at: string, seen: Set<object>, test: (value: unknown) => boolean): string | undefined {
  if (test(value)) return at
  if (value === null || typeof value !== 'object' || seen.has(value)) return undefined
  seen.add(value)
  let entries: Iterable<[unknown, unknown]>
  if (Array.isArray(value)) entries = value.entries()
  else if (value instanceof Map || value instanceof Set) entries = value.entries()
  else if (isPlain(value)) entries = Object.entries(value)
  else return undefined
  for (const [key, below] of Array.from(entries)) {
    const found = pointerOf(below, `${at}/${segment(String(key))}`, seen, test)
    if (found !== undefined) return found
  }
  return undefined
}

// ---- a chain that arrives while the slot is empty (VE7 to VE9) --------------------------------------------------------

/** VE7: the key the projections put on every chain; spelled here so that nothing of them is loaded. */
const CHAIN_MARK = Symbol.for('@warfog/projections/chain')

const isMarked = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && Object.prototype.hasOwnProperty.call(value, CHAIN_MARK) &&
  (value as any)[CHAIN_MARK] === true

function notLoaded(at: string, ...cause: [] | [unknown]): CrafterError {
  return ravioliError(
    RavioliCode.invalidValue,
    `A chain stands at \`${at}\`. The views are not loaded: import \`view\` from '@warfog/ravioli-next/views'.`,
    ...cause,
  )
}

/**
 * VE8: asked only when the container refused `result`. The error of the first chain found in it, caused by the
 * container's; `undefined` when there is none, and the container's error then stands.
 */
export function strayChain(result: unknown, cause: unknown): CrafterError | undefined {
  if (!isPlain(result)) return undefined
  let at: string | undefined
  // a result that can not be read was refused for that: the container's error stands
  try {
    const seen = new Set<object>()
    for (const key of Object.keys(result)) {
      at = pointerOf(result[key], `/${segment(key)}`, seen, isMarked)
      if (at !== undefined) break
    }
  } catch { return undefined }
  return at === undefined ? undefined : notLoaded(at, cause)
}

/** VE9: a static result is no container; its root keys alone are tested, once. */
export function refuseStrayRoot(result: unknown): void {
  if (!isPlain(result)) return
  for (const key of Object.keys(result)) if (isMarked(result[key])) throw notLoaded(`/${segment(key)}`)
}
