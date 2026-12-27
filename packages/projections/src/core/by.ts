/**
 * The links that have a `by` (spec/VIEWS-JOIN.md, JK1 to JK12): the text each record of the linked source last gave,
 * the records of each text, the link index that reads them and the state that keys the records before a pass. A chain
 * none of whose links has a `by` makes none of this.
 */
import { Raised, slotValue } from './cut'
import type { Count } from './cut'
import type { Chain, Content, Key } from './index'
import { answersTo, LinkIndex, notAKeyOfRecord, readBy } from './links'
import type { Finder, Linking } from './links'
import type { Slot, Source } from './source'
import type { Changes, Held } from './state'

/** One link with a `by`, in one projection (JK12). */
class ByTable implements Finder {
  /** per record that has a key, the text it last gave */
  private readonly gave = new Map<string, string>()
  /** per text, the record that gives it, or the records once two or more do */
  private readonly holders = new Map<string, string | Set<string>>()
  /** per shared text, the record that is first in the copy, until its holders or the order change */
  private readonly first = new Map<string, string>()
  /** the texts that two records or more give */
  readonly shared = new Set<string>()
  /** the texts that a record a batch touched gave or gives, since the last flush (JK5) */
  readonly changed = new Set<string>()

  constructor(
    private readonly by: (record: unknown) => unknown,
    readonly source: Source,
    private readonly link: number,
  ) {}

  /** JK3: the first record, in the order of the copy, that gave the text. */
  find(text: string): Slot | undefined {
    const ids = this.holders.get(text)
    if (ids === undefined) return undefined
    if (typeof ids === 'string') return this.source.find(ids)
    let id = this.first.get(text)
    if (id === undefined) {
      let rank = Infinity
      for (const other of ids) {
        const at = this.source.rank(other)
        if (at < rank) {
          rank = at
          id = other
        }
      }
      this.first.set(text, id!)
    }
    return this.source.find(id!)
  }

  /** JK2: every record, in the order of the copy. */
  build(): void {
    for (let s = this.source.first; s !== null; s = s.next) this.take(s.id, s)
    // no row is named after a build: nothing is kept of it (JK12)
    this.changed.clear()
  }

  /** JK2: the records that a batch wrote, added or moved; one that left is not given to `by`. */
  rekey(): void {
    this.changed.clear()
    if (this.source.reordered) this.first.clear()
    for (const id of this.source.dirty.keys()) this.take(id, this.source.find(id))
  }

  /** The text of the record in a slot, `undefined` for a record with no key (JK4, JK7). */
  private keyOf(id: string, slot: Slot): string | undefined {
    // called on its own: a `by` is given no `this`
    const by = this.by
    let given: unknown
    try {
      given = by(slotValue(slot))
    } catch (e) {
      throw new Raised('threw', 'link', null, e, this.link, id)
    }
    const text = readBy(given)
    if (text === undefined) throw new Raised('bad-link-by', 'link', null, notAKeyOfRecord(given), this.link, id)
    return text === null ? undefined : text
  }

  private take(id: string, slot: Slot | undefined): void {
    const text = slot === undefined ? undefined : this.keyOf(id, slot)
    const old = this.gave.get(id)
    if (old !== undefined) this.touch(old)
    if (text !== undefined) this.touch(text)
    if (old === text) return
    if (old !== undefined) {
      const ids = this.holders.get(old)!
      if (typeof ids === 'string') this.holders.delete(old)
      else {
        ids.delete(id)
        if (ids.size === 1) {
          this.holders.set(old, ids.values().next().value as string)
          this.shared.delete(old)
        }
      }
    }
    if (text === undefined) {
      this.gave.delete(id)
      return
    }
    this.gave.set(id, text)
    const ids = this.holders.get(text)
    if (ids === undefined) this.holders.set(text, id)
    else if (typeof ids === 'string') {
      this.holders.set(text, new Set([ids, id]))
      this.shared.add(text)
    } else ids.add(id)
  }

  private touch(text: string): void {
    this.changed.add(text)
    this.first.delete(text)
  }
}

/** The link index of a chain with a `by`: its targets and the rows it names go by the texts (JK5). */
export class KeyedLinkIndex extends LinkIndex {
  private readonly tables: ReadonlyArray<ByTable | null>

  /** The build: every `by` runs here, before the first `key` (JK2). */
  constructor(linking: Linking, main: Source) {
    super(linking, main)
    this.tables = linking.bys!.map((by, i) => (by === undefined ? null : new ByTable(by, linking.sources[i], i)))
    this.targets = this.tables.map((table, i) => table ?? linking.sources[i])
    for (const table of this.tables) if (table !== null) table.build()
  }

  rekey(): void {
    for (const table of this.tables) if (table !== null) table.rekey()
  }

  /** JK3: a reorder touches the rows only where a key is shared. */
  touched(): boolean {
    return super.touched() || this.tables.some(table => table !== null && table.source.reordered && table.shared.size > 0)
  }

  named(derived: (key: Key) => boolean): Set<Key> {
    const out = new Set<Key>()
    const name = (i: number, value: string): void => {
      const keys = this.rowsOf[i].get(value)
      if (keys === undefined) return
      for (const key of keys) if (!derived(key)) out.add(key)
    }
    this.tables.forEach((table, i) => {
      const source = this.linking.sources[i]
      if (table === null) {
        for (const id of source.dirty.keys()) name(i, answersTo(source, id))
        return
      }
      for (const text of table.changed) name(i, text)
      if (source.reordered) for (const text of table.shared) name(i, text)
    })
    return out
  }
}

/** The state of a terminal whose links have a `by`: the records are keyed before any `key` or stage of a pass (JK2). */
export class KeyedState implements Held {
  constructor(private readonly held: Held, private readonly index: KeyedLinkIndex) {}

  get size(): number {
    return this.held.size
  }

  content(): Content {
    return this.held.content()
  }

  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    this.index.rekey()
    return this.held.delta(source, chain, context, count)
  }

  fold(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    this.index.rekey()
    return this.held.fold(source, chain, context, count)
  }
}
