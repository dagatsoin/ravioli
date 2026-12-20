/**
 * Snapshots and wire forms of a subtree. Methods of the kernel (`this: Core`), assigned to its prototype in core.ts.
 */
import { Coll, MapNode, ModelNode } from './nodes'
import { leafWire } from './leaf'
import type { Core } from './core'

export const SnapshotOps = {
  // ---- snapshots -------------------------------------------------------------------------------------

  /**
   * The user snapshot of a subtree. Read by an observer, it subscribes to what it reads (choice 31 of API.md §5): the
   * slots of each model and the length, order and values of each collection, O(what is read).
   */
  snapshot(this: Core, n: any): any {
    const obs = this.current !== null
    if (n instanceof ModelNode) {
      const o: any = {}
      if (obs && n.$t.open === true) this.track(n, '$keys')
      for (const prop of n.$t.keys as string[]) {
        if (obs) this.track(n, prop)
        const v = n.$v[prop]
        o[prop] = v instanceof ModelNode || v instanceof Coll ? this.snapshot(v) : leafWire(n.$t.props[prop], v)
      }
      return o
    }
    if (n instanceof Coll) {
      if (obs) {
        this.track(n, 'len')
        this.track(n, 'order')
        this.track(n, 'vals')
      }
      if (n.$kind === 'map') {
        const o: any = {}
        for (let t = n.$head; t; t = t.next) o[t.key] = this.snapshot(t.v)
        return o
      }
      const out: any[] = []
      for (let t = n.$head; t; t = t.next) out.push(n.$kind === 'set' ? t.v : this.snapshot(t.v))
      return out
    }
    return n
  },

  wireOf(this: Core, n: any): any {
    if (n instanceof ModelNode) {
      const o: any = { $id: n.$id }
      for (const prop of n.$t.keys as string[]) {
        const v = n.$v[prop]
        o[prop] = v instanceof ModelNode || v instanceof Coll ? this.wireOf(v) : leafWire(n.$t.props[prop], v)
      }
      return n.$t.open === true ? this.openTail(n.$t, o) : o
    }
    if (n instanceof Coll) {
      const out: any[] = []
      for (let t = n.$head; t; t = t.next) {
        out.push(n.$kind === 'list' ? { $id: t.key, value: this.wireOf(t.v) } : n.$kind === 'map' ? { $key: t.key, value: this.wireOf(t.v) } : t.v)
      }
      if (n.$kind === 'map') return (n as MapNode).$num ? { $map: out, $keys: 'number' } : { $map: out }
      return n.$kind === 'list' ? { $list: out } : { $set: out }
    }
    return n
  },
}
export type SnapshotOps = typeof SnapshotOps
