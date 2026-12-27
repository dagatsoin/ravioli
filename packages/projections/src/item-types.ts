/**
 * The type of what a function of a view receives (spec/VIEWS.md, VW12; spec/VIEWS-JOIN.md, JN-T8): the plain copy of
 * FN2, derived from the value type of Crafter. Types only.
 */
import type { CrafterDate, CustomObject, List, RefMark } from '@warfog/crafter'

/** The key that Crafter's mark puts on the value type of a reference field. */
type MarkKey = keyof RefMark<never>

declare const TARGET: unique symbol

/** A reference in the copy: it names its target and nothing more. The phantom keeps what it designates, invariant. */
export type CopyRef<V> = { readonly $ref: string } & { readonly [TARGET]?: (v: V) => V }

export type PlainCopy<T> =
  0 extends 1 & T ? T
  : T extends string | number | boolean | null | undefined ? T
  : MarkKey extends keyof T ? CopyRef<T extends RefMark<infer V> ? V : never>
  : T extends CrafterDate ? { readonly $custom: 'Date'; readonly state: number }
  : T extends List<infer U> ? ReadonlyArray<PlainCopy<U>>
  // Map before Set: a Map is structurally a ReadonlySet, the reverse is not
  : T extends ReadonlyMap<any, infer U> ? { readonly [k: string]: PlainCopy<U> }
  : T extends ReadonlySet<infer U> ? ReadonlyArray<U>
  : T extends ReadonlyArray<infer U> ? ReadonlyArray<PlainCopy<U>>
  : T extends CustomObject<infer S> ? { readonly $custom: string; readonly state: S }
  : { readonly [K in keyof T]: PlainCopy<T[K]> }

/** The item of a function: a plain copy with its `$id`. */
export type Item<V> = PlainCopy<V> & { readonly $id: string }
