/** Type-level test helpers. No dependency. (Same three types as packages/crafter/test/types/helpers.ts.) */

/** True only when X and Y are the very same type (strict: distinguishes readonly, optionality, any). */
export type Equal<X, Y> =
  (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false

/** True when each type is assignable to the other (looser than Equal: ignores how an object type is spelled). */
export type Mutual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

/** Fails to compile unless T is `true`. */
export type Expect<T extends true> = T
