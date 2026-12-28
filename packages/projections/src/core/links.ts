/**
 * The links of a chain (spec/VIEWS.md, LK1 to LK6; spec/VIEWS-JOIN.md): what `define` keeps of them, how a `key` is
 * read, how the value it gave finds a slot, the record a stage receives, and the link index of one projection. A chain
 * with no link makes none of this.
 */
import { Raised, slotValue } from './cut'
import type { Key, Link } from './index'
import type { Slot, Source } from './source'

/** The links of one projection, as `define` took them; one entry per link in `names`, `keys` and `sources`. */
export interface Linking {
  readonly names: readonly string[]
  readonly keys: ReadonlyArray<Link['key']>
  readonly sources: readonly Source[]
  /** the linked sources other than the main one, each once, in the order of the links */
  readonly others: readonly Source[]
  /** the `by` of each link; `null` for a chain none of whose links has one (VIEWS-JOIN, JK1) */
  readonly bys: ReadonlyArray<Link['by']> | null
}

/** LK2: the value a `key` gave; `null` for nothing to find; `undefined` for what it may not give. */
export function readKey(given: unknown): string | null | undefined {
  if (given === null || given === undefined) return null
  if (typeof given === 'string') return given
  if (typeof given !== 'object' || Array.isArray(given)) return undefined
  const members = Object.keys(given as object)
  if (members.length !== 1 || members[0] !== '$ref') return undefined
  const ref = (given as { $ref: unknown }).$ref
  return typeof ref === 'string' ? ref : undefined
}

export const NOT_A_KEY = 'a key gives a reference, a text, null or undefined'

/** What finds the slot of a link: the linked source, by the id, or the table of a `by` (VIEWS-JOIN, JK1). */
export interface Finder {
  find(value: string): Slot | undefined
}

/** LK3, the one place that says how the value of a `key` finds a slot: by the id, or by what a `by` gave. */
export const targetSlot = (finder: Finder, value: string | null): Slot | undefined =>
  value === null ? undefined : finder.find(value)

/** JK4: the text a `by` gave; `null` for no key; `undefined` for what it may not give. */
export function readBy(given: unknown): string | null | undefined {
  if (given === null || given === undefined) return null
  return typeof given === 'string' ? given : undefined
}

/** The error of a `by` that gives what it may not; it carries the value, for the message of the owner (JK7). */
export const notAKeyOfRecord = (given: unknown): TypeError =>
  Object.assign(new TypeError('a by gives a text, null or undefined'), { given })

/** LK3, the other way round (LK6): the value a dirty slot of a linked source answers to by the id is its id alone. */
export const answersTo = (_source: Source, id: string): string => id

/** LK4: the record starts as the fields of the context; each joined object is then put under the name of its link. */
export const recordOf = (context: unknown): Record<string, unknown> =>
  context === undefined ? {} : { ...(context as Record<string, unknown>) }

/** LK5: per link, the value each element gave and the elements that gave each value. */
export class LinkIndex {
  private readonly gave: Array<Map<Key, string>>
  /** per link, the elements that gave each value */
  protected readonly rowsOf: Array<Map<string, Set<Key>>>
  /** for a Map main source only: the slot of each element indexed; in a list the key is the slot */
  private readonly slots: Map<Key, string> | null
  /** per link, what finds its slot: the linked source, or the table of its `by` */
  protected targets: readonly Finder[]

  constructor(protected readonly linking: Linking, private readonly main: Source) {
    this.gave = linking.keys.map(() => new Map<Key, string>())
    this.rowsOf = linking.keys.map(() => new Map<string, Set<Key>>())
    this.slots = main.isMap ? new Map() : null
    this.targets = linking.sources
  }

  private joined(i: number, value: string | null): unknown {
    const slot = targetSlot(this.targets[i], value)
    return slot === undefined ? undefined : slotValue(slot)
  }

  /** The `key`s of one element run, its entries move, and the record of its stages is made (LK2, LK4). */
  run(key: Key, slot: Slot, context: unknown): unknown {
    const { names, keys } = this.linking
    const item = slotValue(slot)
    const record = recordOf(context)
    if (this.slots !== null) this.slots.set(key, slot.id)
    for (let i = 0; i < keys.length; i++) {
      // called on its own: a `key` is given no `this`
      const fn = keys[i]
      let given: unknown
      try {
        given = fn(item, context)
      } catch (e) {
        throw new Raised('threw', 'link', key, e, i)
      }
      const value = readKey(given)
      if (value === undefined) throw new Raised('bad-link-key', 'link', key, new TypeError(NOT_A_KEY), i)
      this.move(i, key, value)
      record[names[i]] = this.joined(i, value)
    }
    return Object.freeze(record)
  }

  private move(i: number, key: Key, value: string | null): void {
    const gave = this.gave[i]
    const old = gave.get(key)
    if (old === (value === null ? undefined : value)) return
    if (old !== undefined) {
      const keys = this.rowsOf[i].get(old)!
      keys.delete(key)
      if (keys.size === 0) this.rowsOf[i].delete(old)
    }
    if (value === null) {
      gave.delete(key)
      return
    }
    gave.set(key, value)
    const keys = this.rowsOf[i].get(value)
    if (keys === undefined) this.rowsOf[i].set(value, new Set([key]))
    else keys.add(key)
  }

  /** The element left the main source: its entries leave. */
  drop(key: Key): void {
    for (let i = 0; i < this.gave.length; i++) this.move(i, key, null)
    if (this.slots !== null) this.slots.delete(key)
  }

  /** Has a linked source a slot that a batch touched? */
  touched(): boolean {
    for (const source of this.linking.sources) if (source.dirty.size > 0) return true
    return false
  }

  /** LK6, 2: the elements named for the dirty slots of the linked sources, those `derived` already left out. */
  named(derived: (key: Key) => boolean): Set<Key> {
    const out = new Set<Key>()
    for (let i = 0; i < this.rowsOf.length; i++) {
      const source = this.linking.sources[i]
      for (const id of source.dirty.keys()) {
        const keys = this.rowsOf[i].get(answersTo(source, id))
        if (keys === undefined) continue
        for (const key of keys) if (!derived(key)) out.add(key)
      }
    }
    return out
  }

  /** The slot of an element of the main source that no batch touched. */
  slotOf(key: Key): Slot {
    return this.main.slot(this.slots === null ? key : this.slots.get(key)!)
  }

  /** The record of an element derived without its `key`s, from the values the index holds (LK6, 2). */
  recall(key: Key, context: unknown): unknown {
    const { names } = this.linking
    const record = recordOf(context)
    for (let i = 0; i < names.length; i++) {
      const value = this.gave[i].get(key)
      record[names[i]] = this.joined(i, value === undefined ? null : value)
    }
    return Object.freeze(record)
  }
}
