/** The schema shared by the type tests. Every public type constructor appears at least once. */
import {
  bool, custom, frozen, Instance, InputOf, list, map, model, nullable, num, opaque, reference, set, SnapshotOf, str,
} from '../../src'

export class Decimal {
  value = '0'
  hydrate(state: { value: string }): void {
    this.value = state.value
  }
  subscribe(_listener: (state: { value: string }) => void): () => void {
    return () => {}
  }
}

export class Socket {
  fd = 0
}

/** A class that lacks `hydrate`: not a valid `custom` class. */
export class Plain {
  x = 1
}

export const Address = model('Address', { street: str, zip: nullable(str) })

export const User = model('User', {
  name: str,
  age: num,
  active: bool,
  address: Address,
  home: nullable(Address),
  tags: list(str),
  addrs: list(Address),
  scores: map(num),
  byName: map(Address),
  flags: set(str),
  levels: set(num),
  cfg: frozen<{ theme: string; sizes: number[] }>({ theme: 'light', sizes: [1, 2] }),
  sock: opaque('Socket', () => new Socket()),
  price: custom('Decimal', Decimal),
  best: reference(Address),
  maybeBest: reference(Address, { onDelete: 'nullify' }),
})

export type U = Instance<typeof User>
export type S = SnapshotOf<typeof User>
export type I = InputOf<typeof User>
export type A = Instance<typeof Address>
export type AS = SnapshotOf<typeof Address>
export type AI = InputOf<typeof Address>
