/**
 * Type tests of `list.getById(id)` (spec/API.md section 5, "Direct access by id"; choice 63). Red until the member exists.
 * Checked by `tsc --noEmit -p test/types`. Every `@ts-expect-error` has a positive control just above it.
 */
import { Instance, list, map, model, set, str } from '../../src'
import { Equal, Expect } from './helpers'

const Todo = model('Todo', { title: str })
const Board = model('Board', { todos: list(Todo), tags: list(str), byKey: map(Todo), labels: set(str) })

declare const b: Instance<typeof Board>

export type GetByIdTyping = [
  Expect<Equal<ReturnType<typeof b.todos.getById>, Instance<typeof Todo> | undefined>>,
  Expect<Equal<Parameters<typeof b.todos.getById>, [id: string]>>,
  Expect<Equal<ReturnType<typeof b.tags.getById>, string | undefined>>,
]

b.byKey.get('k') // control: a map is read by its key
b.labels.has('a') // control
export const found: Instance<typeof Todo> | undefined = b.todos.getById('id')
// @ts-expect-error the result may be undefined: it must be narrowed before use
export const unnarrowed: string = b.todos.getById('id').title
// @ts-expect-error the id is a string
b.todos.getById(1)
// @ts-expect-error the id is required
b.todos.getById()
// @ts-expect-error a map has no getById (its key is the direct access)
b.byKey.getById('k')
// @ts-expect-error a set has no getById
b.labels.getById('a')
