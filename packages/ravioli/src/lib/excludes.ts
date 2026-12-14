import { ControlStatePredicate } from "./api/predicate";

type Entry<T extends string> = [T, ControlStatePredicate<any, any, T>];

/**
 * Control states which are never true together. Every pair of the list is
 * excluded.
 */
export type Exclusion<T extends string = string> = T[];

/**
 * Check the declarations of exclusion. Nothing here depends on the model data:
 * it runs once, in `create`, after the predicates were validated, so every
 * name which is referred to is known and the trees have no cycle.
 */
export function validateExclusions<T extends string>(
  controlStatePredicates: Array<Entry<T>>,
  exclusions: Array<Exclusion<T>>
): void {
  const names = controlStatePredicates.map(([name]) => name);

  exclusions.forEach((exclusion) => {
    if (!Array.isArray(exclusion) || exclusion.length < 2) {
      throw new Error(
        `[RAVIOLI] An exclusion needs two control states at least, got ${
          Array.isArray(exclusion) ? exclusion.length : typeof exclusion
        }.`
      );
    }
    exclusion.forEach((name, at) => {
      if (names.indexOf(name) === -1) {
        throw new Error(
          `[RAVIOLI] The exclusion of ${exclusion.join(", ")} refers to ${name}, which is not a control state.`
        );
      }
      if (exclusion.indexOf(name) !== at) {
        throw new Error(
          `[RAVIOLI] The exclusion of ${exclusion.join(", ")} names ${name} twice: a control state can not be excluded with itself.`
        );
      }
    });
    forEachPair(exclusion, (one, other) => {
      if (implied(one, controlStatePredicates).indexOf(other) > -1) {
        throw new Error(
          `[RAVIOLI] ${one} and ${other} are declared exclusive, but ${one} implies ${other}: ${one} could never be true.`
        );
      }
      if (implied(other, controlStatePredicates).indexOf(one) > -1) {
        throw new Error(
          `[RAVIOLI] ${one} and ${other} are declared exclusive, but ${other} implies ${one}: ${other} could never be true.`
        );
      }
    });
  });
}

/**
 * The first excluded pair which is true together in these control states.
 */
export function findViolation<T extends string>(
  controlStates: T[],
  exclusions: Array<Exclusion<T>>
): [T, T] | undefined {
  for (let i = 0; i < exclusions.length; i++) {
    const active = exclusions[i].filter((name) => controlStates.indexOf(name) > -1);
    if (active.length > 1) {
      return [active[0], active[1]];
    }
  }
  return undefined;
}

export function toViolation(
  pair: [string, string],
  where: string
): Error {
  return new Error(
    `[RAVIOLI] Excluded control states ${pair[0]} and ${pair[1]} are both true ${where}.`
  );
}

/**
 * What must be true when this control state is, as far as its tree says. A
 * function, a negation and a `previous` leaf are opaque: they imply nothing.
 */
export function implied<T extends string>(
  name: T,
  controlStatePredicates: Array<Entry<T>>
): T[] {
  const entry = controlStatePredicates.filter(([id]) => id === name)[0];
  return entry === undefined ? [] : impliedBy(entry[1], controlStatePredicates);
}

function impliedBy<T extends string>(
  node: any,
  all: Array<Entry<T>>
): T[] {
  if (typeof node === "string") {
    return unique([node as T].concat(implied(node as T, all)));
  }
  if (node === null || typeof node !== "object") {
    return [];
  }
  if ("and" in node) {
    return unique(
      node.and.reduce(
        (list: T[], member: any) => list.concat(impliedBy(member, all)),
        []
      )
    );
  }
  if ("or" in node) {
    const lists: T[][] = node.or.map((member: any) => impliedBy(member, all));
    return lists.reduce((common, list) =>
      common.filter((name) => list.indexOf(name) > -1)
    );
  }
  return [];
}

function unique<T>(list: T[]): T[] {
  return list.filter((item, at) => list.indexOf(item) === at);
}

function forEachPair<T>(list: T[], visit: (one: T, other: T) => void): void {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      visit(list[i], list[j]);
    }
  }
}
