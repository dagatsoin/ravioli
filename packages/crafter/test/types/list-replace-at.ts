/**
 * Type tests of `list.replaceAt(index, item)` (spec/API.md section 5, "Replacing one element"; choice 64). Red until the
 * member exists. Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Instance, list, map, model, set, str } from '../../src'
import { Equal, Expect } from './helpers'

const Todo = model('Todo', { title: str })
const Board = model('Board', { todos: list(Todo), tags: list(str), byKey: map(Todo), labels: set(str) })

declare const b: Instance<typeof Board>
declare const todo: Instance<typeof Todo>

export type ReplaceAtTyping = [
  Expect<Equal<ReturnType<typeof b.todos.replaceAt>, Instance<typeof Todo>>>,
  Expect<Equal<Parameters<typeof b.todos.replaceAt>, [index: number, item: Instance<typeof Todo>]>>,
  Expect<Equal<ReturnType<typeof b.tags.replaceAt>, string>>,
  Expect<Equal<Parameters<typeof b.tags.replaceAt>, [index: number, item: string]>>,
]

export const old: Instance<typeof Todo> = b.todos.replaceAt(0, todo)
export const oldTag: string = b.tags.replaceAt(0, 'z')
// @ts-expect-error the index is a number
b.todos.replaceAt('0', todo)
// @ts-expect-error the item is an element of the list
b.todos.replaceAt(0, 'text')
// @ts-expect-error a list of texts takes texts
b.tags.replaceAt(0, 1)
// @ts-expect-error the item is required
b.todos.replaceAt(0)
// @ts-expect-error the old occupant is not a string
export const wrong: string = b.todos.replaceAt(0, todo)
// @ts-expect-error a map has no replaceAt (set(key, value) is that operation)
b.byKey.replaceAt(0, todo)
// @ts-expect-error a set has no replaceAt
b.labels.replaceAt(0, 'a')
