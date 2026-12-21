import { Instance, list, map, model, pathOf, sameContent, set, str } from '../../src'
import { Equal, Expect } from './helpers'

const Todo = model('Todo', { title: str })
const Board = model('Board', { todos: list(Todo), byKey: map(Todo), labels: set(str) })

declare const b: Instance<typeof Board>

// pathOf (choice 65): a node in, a string or undefined out (the detached node is typed)
export type PathOfTyping = [
  Expect<Equal<ReturnType<typeof pathOf>, string | undefined>>,
  Expect<Equal<Parameters<typeof pathOf>, [node: unknown]>>,
  Expect<Equal<ReturnType<typeof sameContent>, boolean>>,
  Expect<Equal<Parameters<typeof sameContent>, [a: unknown, b: unknown]>>,
]

export const rootPath: string | undefined = pathOf(b)
export const listPath: string | undefined = pathOf(b.todos)
export const mapPath: string | undefined = pathOf(b.byKey)
export const setPath: string | undefined = pathOf(b.labels)
export const elementPath: string | undefined = pathOf(b.todos.at(0))
// @ts-expect-error the result may be undefined (a detached node): it must be narrowed before use
export const unnarrowed: string = pathOf(b.todos)
// @ts-expect-error the node is required
pathOf()
// @ts-expect-error one argument only
pathOf(b, b)

// sameContent (choice 65): two values of any kind, a boolean, not a type guard
export const same: boolean = sameContent({ a: 1 }, [1])
export function notAGuard(x: unknown): number {
  if (sameContent(x, 1)) {
    // @ts-expect-error not a type guard: x is still unknown
    return x + 1
  }
  return 0
}
// @ts-expect-error two arguments are required
sameContent(1)
// @ts-expect-error two arguments only
sameContent(1, 2, 3)
