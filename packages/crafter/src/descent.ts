/**
 * The descent of an instance assignment (spec/API.md section 5, "Assigning an instance", H5 to H12b; choice 62, decision B).
 * Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 *
 * A place (a model field, a list position, a map value) that holds a node before the commit and another node after it,
 * the first being dead, is a replacement: the node before is the old node, the other the new node, a pair. The readers of
 * the place wake as always (they read a channel of the parent that changed). This file serves the readers that HOLD a node
 * of a pair (they read things of the old node without reading its place): the old node and the new one are walked side by
 * side, a channel of the old node that has readers is compared with the same thing of the new node, and
 * - the thing differs: its readers are woken (through one source that they all list as a changed source);
 * - the thing is equal: its readers are handed over, their source becomes the same thing of the new node.
 * References are leaves, places are compared by occupant, no user code runs. The walk enters only the branches of the old
 * subtree that `Core.kill` marked (a node or a collection with channels, or with such under it). When nothing is marked
 * (`hot === null`: nobody can observe a pair) nothing is walked or compared: a model field, and a list in the shape of
 * `splice(i, 1, x)` / `replaceAt`, keep only the id of the new node in `$why` (no node is retained) and the message of
 * `DEAD_INSTANCE` is built when it is thrown. Maps, open places and the other shapes of list still allocate, via `pairColl`.
 *
 * The pairs of a list are named by anchor and rank (choice 62, arbitration of the review of the walker): the anchor of a
 * cell that left or arrived is the last cell before it that stays, its rank the number of cells that left (or arrived)
 * since that anchor. One forward pass per view over each run of such cells, O(L + A).
 */
import { Cell, Chan, Coll, ModelNode, sigOfNode } from './nodes'
import type { Node } from './nodes'
import { sameLeaf } from './leaf'
import { Autorun, Computed, Obs } from './observe'
import type { Core } from './core'
import type { RT } from './schema'

/** What names the place of a pair and the new node, for the message of `DEAD_INSTANCE` (H12b), built when it is thrown. */
export class Why {
  constructor(
    /** The list or the map that holds the place (null: a field of a model). */
    readonly c: Coll | null,
    /** The field, or the field of the collection. */
    readonly place: string,
    /** The key of a map. */
    readonly key: string | null,
    /** The id and the type name of the new node. */
    readonly id: string,
    readonly type: string,
  ) {}
}

/** The channels handed over are kept flat, four words each: the old channel, then what names the new one (owner, kind, key). */
interface Walk {
  changed: Set<Chan>
  /** The number of the walk: a reader of a place has `pl === w` (woken by the commit, neither compared nor handed over), a reader woken by the walk has `wk === w`. */
  w: number
  woken: Set<Obs> | null
  hand: any[] | null
}

const ADVICE =
  'Pass the id of the element (idOf(node)) to the code that needs it, not the object, and read it back with list.getById(id) ' +
  'so that the code reads the place itself.'

const typeOf = (n: ModelNode): string => sigOfNode(n).name

export const DescentOps = {
  /** The message of `DEAD_INSTANCE` for a node (H12b): what replaced it when a replacement killed it, else that it was removed. */
  deadMessage(this: Core, n: ModelNode): string {
    // (the owner of a collection that left its slot is a placeholder with no type, open.ts)
    if (n.$t === undefined) return `this collection is dead: it left its slot. ${ADVICE}`
    const head = `the ${typeOf(n)} instance "${n.$id}" is dead: `
    const w: Why | null = this.whyOf(n)
    if (w !== null) return `${head}${this.placeText(w)}. ${ADVICE}`
    // a node below a pair died with the node that held it
    let p: Node | null = n.$parent
    while (p !== null) {
      const a: ModelNode = p instanceof ModelNode ? p : p.$owner
      const wa: Why | null = this.whyOf(a)
      if (wa !== null) return `${head}it was held by the ${typeOf(a)} instance "${a.$id}", which died: ${this.placeText(wa)}. ${ADVICE}`
      p = a.$parent
    }
    return `${head}it was removed (or it was never published). ${ADVICE}`
  },

  /** The `Why` of a dead node: kept as is when the pair was walked, built now when only the id of the new node was kept (nobody could observe the pair). */
  whyOf(this: Core, n: ModelNode): Why | null {
    const w = n.$why
    if (w === null || w instanceof Why) return w
    // `w` is the id of the new node (a string: no node is retained); the type name is that of the place
    const p = n.$oldParent
    if (p instanceof Coll) {
      // only a list is paired cold (`pairCold`): its item type is one model type
      if (p.$kind !== 'list') throw new Error('descent: a cold pair of a collection that is not a list')
      return new Why(p, p.$prop, null, w, p.$item.name)
    }
    return new Why(null, n.$oldPkey as string, null, w, this.fieldOf(p as ModelNode, n.$oldPkey as string).name)
  },

  /**
   * What a dead node keeps for its message when nobody can observe the pair: the id of the new node (no node is retained) when
   * the place has one model type that names the new node; else (an open place, whose types may be pending) a `Why`.
   */
  coldWhy(this: Core, o: ModelNode, x: ModelNode): Why | string {
    const p = o.$oldParent
    let r: RT | null = null
    if (p instanceof ModelNode) {
      if (!p.$open) r = this.fieldOf(p, o.$oldPkey as string)
    } else if (p instanceof Coll && !p.$owner.$open && p.$kind === 'list') r = p.$item
    if (r !== null && r.kind === 'model' && typeof r.name === 'string' && r.name === sigOfNode(x).name) return x.$id
    return p instanceof Coll ? new Why(p, p.$prop, null, x.$id, typeOf(x)) : new Why(null, o.$oldPkey as string, null, x.$id, typeOf(x))
  },

  /** What the pair says of its place and of the new node. A list names the position the new node has now. */
  placeText(this: Core, w: Why): string {
    const c = w.c
    const by = `by the ${w.type} instance "${w.id}"`
    if (c === null) return `the place ${w.place} was replaced ${by}`
    if (c.$kind === 'map') return `the place ${w.place}[${w.key}] was replaced ${by}`
    const cell = c.$owner.$live ? c.$idx.get(w.id) : undefined
    if (cell === undefined || !cell.live) return `the place ${w.place} was replaced ${by}, which has left the list since`
    return `the place ${w.place}[${this.posOf(c, cell)}] was replaced ${by}`
  },

  /** A node that held a place dies in the commit (`prepare`): remembers the place for `settlePlaces` (O(1)). */
  notePlace(this: Core, n: ModelNode): void {
    const p = n.$oldParent!
    if (p instanceof ModelNode) {
      const x = p.$v[n.$oldPkey!]
      if (x instanceof ModelNode && x !== n) {
        this.pairs[this.pairN++] = n
        this.pairs[this.pairN++] = x
        this.pairs[this.pairN++] = n.$oldPkey
      }
    } else if (p instanceof Coll && p.$item.kind === 'model') {
      // a collection is noted once per step (its stamp)
      if (p.$rstep !== this.stepNo) {
        p.$rstep = this.stepNo
        this.replColls[this.replN++] = p
      }
    }
  },

  forgetPlaces(this: Core): void {
    for (let i = 0; i < this.pairN; i++) this.pairs[i] = undefined
    this.pairN = 0
    for (let i = 0; i < this.replN; i++) this.replColls[i] = undefined as any
    this.replN = 0
    this.handMoved = null
    this.handChans = null
  },

  /** `seal`: the commit stands. Settles every place that changed occupant, before the dead nodes let go of their channels. */
  settlePlaces(this: Core, changed: Set<Chan>): void {
    // nobody can observe a pair when no dead node of the commit has a channel, nor holds one under it (`hot`, set by `kill`): the
    // readers of a place are woken by the commit itself. Nothing is walked or compared; a model field and the
    // `splice(i, 1, x)` / `replaceAt` shape allocate nothing (the old node keeps the id of the new one); maps, open places and
    // the other shapes of list still allocate (`Why`, `pairColl`)
    if (this.hot === null) {
      this.settleCold(changed)
      return
    }
    const st: Walk = { changed, w: ++this.walkNo, woken: null, hand: null }
    const pairs = this.pairs
    const n = this.pairN
    for (let i = 0; i < n; i += 3) {
      const o = pairs[i] as ModelNode
      const x = pairs[i + 1] as ModelNode
      if (!o.$live && x.$live) {
        const key = pairs[i + 2] as string
        this.noteReaders(st, (o.$oldParent as ModelNode).$chans?.get(key))
        this.settlePair(o, x, new Why(null, key, null, x.$id, typeOf(x)), st)
      }
    }
    // (the stores are emptied here, not before: a walk does not start another)
    for (let i = 0; i < n; i++) pairs[i] = undefined
    this.pairN = 0
    const colls = this.replColls
    const m = this.replN
    for (let i = 0; i < m; i++) {
      const c = colls[i]
      colls[i] = undefined as any
      this.pairColl(c, st)
    }
    this.replN = 0
    this.endWalk(st, changed)
  },

  /** `settlePlaces` with nothing to observe: no `Walk`, no `endWalk`; the old node of a pair keeps the id of the new node (no `Why`) where the place has one model type, else a `Why`. */
  settleCold(this: Core, changed: Set<Chan>): void {
    const pairs = this.pairs
    const n = this.pairN
    for (let i = 0; i < n; i += 3) {
      const o = pairs[i] as ModelNode
      const x = pairs[i + 1] as ModelNode
      if (!o.$live && x.$live) o.$why = this.coldWhy(o, x)
    }
    for (let i = 0; i < n; i++) pairs[i] = undefined
    this.pairN = 0
    const colls = this.replColls
    const m = this.replN
    for (let i = 0; i < m; i++) {
      const c = colls[i]
      colls[i] = undefined as any
      this.pairCold(c, changed)
    }
    this.replN = 0
  },

  /**
   * A list that lost an element, with nothing to observe. The shape of `splice(i, 1, x)` and `replaceAt` (one cell left, one
   * arrived, the same anchor) is paired directly; a list with no cell that left or none that arrived has no pair; any other
   * shape goes through `pairColl`.
   */
  pairCold(this: Core, c: Coll, changed: Set<Chan>): void {
    if (!c.$owner.$live) return
    if (c.$kind === 'list') {
      const D = this.beforeView
      const A = this.afterView
      let left: Cell | null = null
      let arrived: Cell | null = null
      let simple = true
      for (const t of c.$cells) {
        const d = D.live(t)
        const a = A.live(t)
        if (d === a) continue
        if (d) {
          if (left !== null) simple = false
          left = t
        } else {
          if (arrived !== null) simple = false
          arrived = t
        }
      }
      if (left === null || arrived === null) return
      if (simple) {
        const o = D.val(left)
        const x = A.val(arrived)
        if (!(o instanceof ModelNode) || !(x instanceof ModelNode)) return
        if (D.prev(left) === A.prev(arrived) && !o.$live && x.$live && (x.$linkStep === this.stepNo ? x.$oldParent : x.$parent) !== c) {
          o.$why = this.coldWhy(o, x)
          return
        }
      }
    }
    this.pairColl(c, { changed, w: ++this.walkNo, woken: null, hand: null })
  },

  /** The readers of a place are woken by the commit: they are not walked for (H21). */
  noteReaders(this: Core, st: Walk, ch: Chan | undefined): void {
    if (ch === undefined || ch.observers === null || ch.observers.size === 0 || !st.changed.has(ch)) return
    const w = st.w
    for (const o of ch.observers) o.pl = w
  },

  settlePair(this: Core, o: ModelNode, x: ModelNode, w: Why, st: Walk): void {
    o.$why = w
    if (this.hot !== null && this.hot.has(o)) this.descend(o, x, st)
  },

  /** The elements of a list or a map that were replaced by another node at the same position or key (a pair each). */
  pairColl(this: Core, c: Coll, st: Walk): void {
    if (!c.$owner.$live) return
    const D = this.beforeView
    const A = this.afterView
    let noted = false
    const note = (key?: string): void => {
      if (noted && key === undefined) return
      if (!noted) {
        noted = true
        this.noteReaders(st, c.$chans?.get('order'))
        this.noteReaders(st, c.$chans?.get('vals'))
      }
      if (key !== undefined) this.noteReaders(st, c.$kch?.get(key))
    }
    if (c.$kind === 'map') {
      for (const t of c.$cells) {
        if (!D.live(t) || !A.live(t)) continue
        const o = D.val(t)
        const x = A.val(t)
        if (o instanceof ModelNode && x instanceof ModelNode && o !== x && !o.$live && x.$live && D.link(x).p !== c) {
          note(t.key)
          this.settlePair(o, x, new Why(c, c.$prop, t.key, x.$id, typeOf(x)), st)
        }
      }
      return
    }
    if (c.$kind !== 'list') return
    const stay = (t: Cell): boolean => D.live(t) && A.live(t)
    // The cells that arrived, by run: a run starts after a cell that stays (the anchor) or at the head, and goes on over the
    // cells that arrived; the k-th of the run has rank k. Only a live node that was not in this list can be paired.
    let adds: Map<Cell | null, Array<Cell | undefined>> | null = null
    for (const t of c.$cells) {
      if (!A.live(t) || D.live(t)) continue
      const anchor = A.prev(t)
      if (anchor !== null && !stay(anchor)) continue
      let k = 0
      for (let u: Cell | null = t; u !== null && !stay(u); u = A.next(u), k++) {
        const x = A.val(u)
        if (x instanceof ModelNode && x.$live && D.link(x).p !== c) {
          if (adds === null) adds = new Map()
          let run = adds.get(anchor)
          if (run === undefined) adds.set(anchor, (run = []))
          run[k] = u
        }
      }
    }
    if (adds === null) return
    // The cells that left, by run, the same way: the k-th of a run is paired with the k-th that arrived after the same anchor.
    for (const t of c.$cells) {
      if (!D.live(t) || A.live(t)) continue
      const anchor = D.prev(t)
      if (anchor !== null && !stay(anchor)) continue
      const run = adds.get(anchor)
      if (run === undefined) continue
      let k = 0
      for (let u: Cell | null = t; u !== null && !stay(u) && k < run.length; u = D.next(u), k++) {
        const nc = run[k]
        if (nc === undefined) continue
        const o = D.val(u)
        if (!(o instanceof ModelNode) || o.$live) continue
        const x = A.val(nc) as ModelNode
        note()
        this.settlePair(o, x, new Why(c, c.$prop, null, x.$id, typeOf(x)), st)
      }
    }
  },

  /** Does a channel have a reader that is neither woken nor a reader of the place? (Only those are served by the walk.) */
  served(this: Core, ch: Chan, st: Walk): boolean {
    const obs = ch.observers
    if (obs === null || obs.size === 0) return false
    const w = st.w
    for (const o of obs) if (o.wk !== w && o.pl !== w) return true
    return false
  },

  /** A reader of this channel holds the old node: woken when the thing differs, handed over to `owner`'s channel otherwise. */
  verdict(this: Core, ch: Chan, differs: boolean, st: Walk, owner: ModelNode | Coll, kind: number, key: string | number): void {
    if (differs) {
      const w = st.w
      for (const o of ch.observers!) {
        if (o.pl !== w && o.wk !== w) {
          o.wk = w
          ;(st.woken ||= new Set()).add(o)
        }
      }
    } else {
      ;(st.hand ||= []).push(ch, owner, kind, key)
    }
  },

  /** The channel of `owner` that names `kind` (0 named, 1 key, 2 position, 3 presence) and `key`; created when it does not exist. */
  chanFor(this: Core, owner: ModelNode | Coll, kind: number, key: string | number): Chan {
    if (kind === 0) return this.chanOf(owner, key as string)
    const c = owner as Coll
    let m: Map<any, Chan>
    if (kind === 1) m = c.$kch ||= new Map()
    else if (kind === 3) m = c.$hch ||= new Map()
    else m = c.$pch ||= new Map()
    let ch = m.get(key)
    if (!ch) {
      m.set(key, (ch = new Chan()))
      ch.owner = c
      ch.kind = kind
      ch.hkey = key
      if (kind === 2 && (key as number) > c.$pmax) c.$pmax = key as number
    }
    return ch
  },

  /** Does the thing named `name` of the old node differ from the same thing of the new node? (H7) */
  fieldDiffers(this: Core, o: ModelNode, x: ModelNode, name: string): boolean {
    if (name === '$id') return true
    const D = this.beforeView
    const A = this.afterView
    if (name === '$keys') {
      const a = this.layoutIn(D, o).keys as string[]
      const b = this.layoutIn(A, x).keys as string[]
      return a.length !== b.length || a.some((k, i) => k !== b[i])
    }
    const bv = D.leaf(o, name)
    const av = A.leaf(x, name)
    // a place (a node, a collection): the occupants differ, unless both are empty or the same node moved from one to the other
    if (bv instanceof ModelNode || bv instanceof Coll || av instanceof ModelNode || av instanceof Coll) return bv !== av
    const rt = this.layoutIn(D, o).props[name]
    if (rt === undefined) return !Object.is(bv, av)
    return !sameLeaf(rt, bv, av)
  },

  /** The old node against the new one: its channels that have readers, then the marked nodes and collections under it. */
  descend(this: Core, o: ModelNode, x: ModelNode, st: Walk): void {
    const D = this.beforeView
    const chans = o.$chans
    if (chans !== null) {
      for (const name of chans.keys()) {
        const ch = chans.get(name)!
        if (!this.served(ch, st)) continue
        this.verdict(ch, this.fieldDiffers(o, x, name), st, x, 0, name)
      }
    }
    // only the fields that held a marked child are read, no other slot of the node. Two sources: the fields that hold a marked
    // child after the commit (noted by `kill`), and the fields written in the step whose old value is a marked child (the
    // notebook of the node: the child may have left the field, `kill` of the parent no longer sees it)
    const kids = this.hotKids === null ? undefined : this.hotKids.get(o)
    if (kids !== undefined) {
      for (let i = 0; i < kids.length; i++) this.descendKid(D.leaf(o, kids[i]), x, kids[i], st)
    }
    if (o.$vstep === this.stepNo) {
      const tl = o.$touched
      for (let i = 0, e = o.$tn; i < e; i += 2) {
        const bv = tl[i + 1]
        if ((bv instanceof ModelNode || bv instanceof Coll) && (kids === undefined || !kids.includes(tl[i]))) this.descendKid(bv, x, tl[i], st)
      }
    }
  },

  /** The old occupant `bv` of the field `prop` of the old node, against the occupant of the same field of the new node `x`. */
  descendKid(this: Core, bv: any, x: ModelNode, prop: string, st: Walk): void {
    if (bv instanceof ModelNode) {
      if (!this.hot!.has(bv)) return
      const av = this.afterView.leaf(x, prop)
      if (av instanceof ModelNode && av !== bv && !bv.$live && av.$live) this.descend(bv, av, st)
    } else if (bv instanceof Coll) {
      if (!this.hot!.has(bv)) return
      const av = this.afterView.leaf(x, prop)
      if (av instanceof Coll && av !== bv) this.descendColl(bv, av, st)
    }
  },

  /** Two collections that hold the places of a pair (the same field of the old and of the new node). */
  descendColl(this: Core, co: Coll, cx: Coll, st: Walk): void {
    const D = this.beforeView
    const A = this.afterView
    let a: Cell[] | null = null
    let b: Cell[] | null = null
    let ma: Map<string, Cell> | null = null
    let mb: Map<string, Cell> | null = null
    const load = (): void => {
      if (a !== null) return
      a = D.cells(co)
      b = A.cells(cx)
    }
    const maps = (): void => {
      load()
      if (ma !== null) return
      ma = new Map()
      mb = new Map()
      for (const t of a!) ma.set(t.key, t)
      for (const t of b!) mb.set(t.key, t)
    }
    if (co.$chans !== null) {
      for (const [name, ch] of co.$chans) {
        if (!this.served(ch, st)) continue
        let differs: boolean
        if (name === 'len') differs = D.len(co) !== A.len(cx)
        else {
          load()
          differs = a!.length !== b!.length
          if (!differs) {
            // the order of a map or a set is its keys, in order; its values are the `vals` channel; a list has its elements
            const keys = name === 'order' && co.$kind !== 'list'
            for (let i = 0; i < a!.length; i++) {
              const ta = a![i]
              const tb = b![i]
              if (keys ? ta.key !== tb.key : !Object.is(D.val(ta), A.val(tb))) {
                differs = true
                break
              }
            }
          }
        }
        this.verdict(ch, differs, st, cx, 0, name)
      }
    }
    if (co.$kch !== null) {
      for (const [key, ch] of co.$kch) {
        if (!this.served(ch, st)) continue
        maps()
        const ta = ma!.get(key)
        const tb = mb!.get(key)
        const differs = ta === undefined || tb === undefined ? ta !== tb : !Object.is(D.val(ta), A.val(tb))
        this.verdict(ch, differs, st, cx, 1, key)
      }
    }
    if (co.$hch !== null) {
      for (const [key, ch] of co.$hch) {
        if (!this.served(ch, st)) continue
        maps()
        this.verdict(ch, ma!.has(key) !== mb!.has(key), st, cx, 3, key)
      }
    }
    if (co.$pch !== null) {
      for (const [i, ch] of co.$pch) {
        if (!this.served(ch, st)) continue
        load()
        const ta = a![i]
        const tb = b![i]
        const differs = !Object.is(ta === undefined ? undefined : D.val(ta), tb === undefined ? undefined : A.val(tb))
        this.verdict(ch, differs, st, cx, 2, i)
      }
    }
    // the nodes held by the two collections: by position in a list, by key in a map
    if (co.$item.kind !== 'model') return
    const hot = this.hot!
    if (co.$kind === 'list') {
      load()
      const n = Math.min(a!.length, b!.length)
      for (let i = 0; i < n; i++) {
        const o = D.val(a![i])
        if (!(o instanceof ModelNode) || !hot.has(o)) continue
        const x = A.val(b![i])
        if (x instanceof ModelNode && o !== x && !o.$live && x.$live) this.descend(o, x, st)
      }
    } else if (co.$kind === 'map') {
      maps()
      for (const [key, ta] of ma!) {
        const o = D.val(ta)
        if (!(o instanceof ModelNode) || !hot.has(o)) continue
        const tb = mb!.get(key)
        if (tb === undefined) continue
        const x = A.val(tb)
        if (x instanceof ModelNode && o !== x && !o.$live && x.$live) this.descend(o, x, st)
      }
    }
  },

  /**
   * The walk is over. The readers that were not woken (and are no readers of a place) are gathered for the hand-over, which
   * `seal` does after its check of the computed values (`finishHandOver`): a channel of the new node is made only for a
   * channel that has such a reader. The others are woken.
   */
  endWalk(this: Core, st: Walk, changed: Set<Chan>): void {
    const hand = st.hand
    const w = st.w
    if (hand !== null) {
      const moved = new Set<Obs>()
      let used: Chan[] | null = null
      for (let i = 0; i < hand.length; i += 4) {
        const ch = hand[i] as Chan
        let any = false
        for (const o of ch.observers!) {
          if (o.wk === w || o.pl === w) continue
          moved.add(o)
          any = true
        }
        if (any) {
          ch.to = this.chanFor(hand[i + 1], hand[i + 2], hand[i + 3])
          ;(used ||= []).push(ch)
        }
      }
      if (used !== null) {
        this.handMoved = moved
        this.handChans = used
      }
    }
    const woken = st.woken
    if (woken !== null) {
      // one source that every woken reader lists and that the commit says has changed: the wake phase takes it from there
      const f = new Chan()
      f.observers = woken
      for (const o of woken) {
        if (o instanceof Autorun) {
          o.srcs.push(f)
          o.seen.push(undefined)
        }
      }
      changed.add(f)
    }
  },

  /** `seal`, after its check of the computed values: the readers gathered by `endWalk` follow their channels to the new node. */
  finishHandOver(this: Core, changed: Set<Chan>): void {
    const moved = this.handMoved!
    const chans = this.handChans!
    this.handMoved = null
    this.handChans = null
    for (const o of moved) (o as Autorun | Computed).handOver(changed)
    for (const ch of chans) ch.to = null
  },
}
export type DescentOps = typeof DescentOps
