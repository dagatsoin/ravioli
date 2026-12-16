/** Recursion through `late` needs an explicit annotation (TypeScript limit), as in MobX State Tree. */
import { Instance, InputOf, late, list, model, nullable, SnapshotOf, str, Type, List } from '../../src'
import { Equal, Expect, Mutual } from './helpers'

interface TreeValue {
  name: string
  parent: TreeValue | null
  children: List<TreeValue>
}
interface TreeSnapshot {
  name: string
  parent: TreeSnapshot | null
  children: TreeSnapshot[]
}
interface TreeInput {
  name: string
  parent?: TreeInput | null
  children?: TreeInput[]
}

export const Tree: Type<TreeValue, TreeSnapshot, TreeInput> = model('Tree', {
  name: str,
  parent: nullable(late((): typeof Tree => Tree)),
  children: list(late((): typeof Tree => Tree)),
})

export type RecursionChecks = [
  Expect<Equal<Instance<typeof Tree>, TreeValue>>,
  Expect<Equal<SnapshotOf<typeof Tree>, TreeSnapshot>>,
  Expect<Equal<InputOf<typeof Tree>, TreeInput>>,
  Expect<Mutual<Instance<typeof Tree>['children'], List<TreeValue>>>,
]

declare const root: Instance<typeof Tree>
export const depthTwo: string | undefined = root.children.at(0)?.children.at(0)?.name
export const parentName: string | undefined = root.parent?.name

// the pattern that keeps hover types short
export interface TreeNode extends Instance<typeof Tree> {}
export const asNode: TreeNode = root
