/**
 * Type tests of `container.createAtom(name)` (spec/API.md section 3, "Net change of the open transaction, and atoms";
 * choice 66, lot C66b). Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just
 * above it. Not in this lot: the members on `ObservableContainer`; `atom` (the name first proposed) does not exist.
 */
import { Container, ObservableContainer } from '../../src'
import type { Atom } from '../../src'
import { Equal, Expect } from './helpers'
import { User } from './schema'

declare const c: Container<typeof User>
declare const oc: ObservableContainer

export type AtomTyping = [
  Expect<Equal<ReturnType<Container<typeof User>['createAtom']>, Atom>>,
  Expect<Equal<Parameters<Container<typeof User>['createAtom']>, [name: string]>>,
  // exactly three members
  Expect<Equal<keyof Atom, 'name' | 'reportObserved' | 'reportChanged'>>,
  Expect<Equal<Atom['name'], string>>,
  Expect<Equal<Atom['reportObserved'], () => void>>,
  Expect<Equal<Atom['reportChanged'], () => void>>,
  // `atom` does not exist on Container<M>
  Expect<Equal<'atom' extends keyof Container<typeof User> ? true : false, false>>,
]

export const atom: Atom = c.createAtom('a')
export const name: string = atom.name
export const observed: void = atom.reportObserved()
export const changed: void = c.transaction(() => atom.reportChanged())

// @ts-expect-error a name is required
c.createAtom()
// @ts-expect-error the name is a string, not a number
c.createAtom(5)
// @ts-expect-error the name is a string, not undefined
c.createAtom(undefined)
// @ts-expect-error no second argument
c.createAtom('a', 'b')
// @ts-expect-error the name is read-only
atom.name = 'b'
// @ts-expect-error reportChanged takes no argument
atom.reportChanged(1)
// @ts-expect-error reportObserved takes no argument
atom.reportObserved(1)
// @ts-expect-error an atom has no value
atom.get()
// @ts-expect-error `atom` is not a member of Container<M>
c.atom('a')

// not on an observable() container in this lot
export const hasMember: boolean = 'createAtom' in oc
// @ts-expect-error ObservableContainer has no createAtom
oc.createAtom('a')
