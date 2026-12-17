/**
 * Type tests of the optional `opaque` factory (spec/API.md section 2 and 8, decision of Daniel of 2026-12-17).
 * Checked by `tsc --noEmit -p test/types`. `opaque(name)` without a factory is a declaration: T cannot be inferred
 * from nothing, so it is given explicitly. Every `@ts-expect-error` has a positive control just above it.
 */
import { InputOf, Instance, model, nullable, opaque, SnapshotOf, str } from '../../src'
import { Equal, Expect } from './helpers'

class Socket {
  constructor(public fd = 0) {}
}

const Holder = model('Holder', {
  name: str,
  withFactory: opaque('Socket', () => new Socket()),
  bare: opaque<'Socket', Socket>('Socket'),
  maybeBare: nullable(opaque<'Socket', Socket>('Socket')),
})

type V = Instance<typeof Holder>
type S = SnapshotOf<typeof Holder>
type I = InputOf<typeof Holder>

export type OptionalOpaque = [
  // the Value is the declared T, with or without a factory
  Expect<Equal<V['withFactory'], Socket>>,
  Expect<Equal<V['bare'], Socket>>,
  Expect<Equal<V['maybeBare'], Socket | null>>,
  // the Snapshot is the marker, whatever the factory
  Expect<Equal<S['bare'], { $opaque: 'Socket' }>>,
  Expect<Equal<S['maybeBare'], { $opaque: 'Socket' } | null>>,
  // never in the Input, with or without a factory
  Expect<Equal<'bare' extends keyof I ? true : false, false>>,
  Expect<Equal<'maybeBare' extends keyof I ? true : false, false>>,
  Expect<Equal<'withFactory' extends keyof I ? true : false, false>>,
]

export const okFactory = opaque('Socket', () => new Socket()) // control
export const okBare = opaque<'Socket', Socket>('Socket') // control
// @ts-expect-error a factory of another type than T
export const badFactory = opaque<'Socket', Socket>('Socket', () => 42)
// @ts-expect-error the name is a string
export const badName = opaque<'Socket', Socket>(42)
