import {
  IObservableValue,
  comparer,
  isBoxedObservable,
  isObservable,
  isObservableMap,
  isObservableObject,
  isObservableSet,
  remove as removeField,
  set as setField,
} from "mobx";
import { ProposalWarning } from "./api/proposalOutcome";
import { ErrorValue, toErrorValue, toRegexValue } from "./values";

/**
 * An instance of a class MobX does not observe: it can not be copied as it
 * is (a private field, what its constructor closed over), so the draft and
 * the model share it, and it is compared by reference. A Date, a RegExp, an
 * Error, a list, a map and a set are not: they are known, and copied.
 */
export function isOpaque(value: unknown): boolean {
  if (value === null || typeof value !== "object") return false;
  if (isObservable(value)) return false;
  if (Array.isArray(value) || value instanceof Map || value instanceof Set) return false;
  if (value instanceof Date || value instanceof RegExp || value instanceof Error) return false;
  const proto = Object.getPrototypeOf(value);
  return proto !== Object.prototype && proto !== null;
}

function isSameError(error: Error, before: { value: ErrorValue }): boolean {
  return comparer.structural(toErrorValue(error), before.value);
}

/**
 * What the model held before a step, deep: each node with the content it had
 * and the reference it was. It tells whether the acceptors changed anything,
 * by content alone, and lets the model be given back what a reader found in
 * it when they changed nothing.
 *
 * The content is compared item by item, at every level (decided by Daniel on
 * 2026-12-08 and 2026-12-09):
 * - the items of an array in order: the order of an array is its content;
 * - the fields of an object, the entries of a map, the members of a set,
 *   whatever their order, as TLA+ and Z3 have none; a map or a set declared
 *   ordered (orderedPaths) in order, as an array;
 * - a RegExp by its source and flags, an Error by its kind, name and message:
 *   types the validators have no word for, said once;
 * - a field which holds undefined is a field which is absent; null is a value;
 * - values as === tells them, 0 being -0, and NaN being NaN.
 * A new reference to the same content is not a change.
 */
export type Snapshot =
  | { kind: "value"; ref: unknown }
  | { kind: "date"; ref: Date; time: number }
  | { kind: "regexp"; ref: RegExp; source: string; flags: string }
  | { kind: "error"; ref: Error; value: ErrorValue }
  | { kind: "array"; ref: unknown[]; items: Snapshot[] }
  | { kind: "map"; ref: Map<unknown, unknown>; entries: Array<[unknown, Snapshot]> }
  | { kind: "set"; ref: Set<unknown>; items: Snapshot[] }
  | { kind: "box"; ref: IObservableValue<unknown>; item: Snapshot }
  | { kind: "object"; ref: object; proto: object | null; entries: Array<[PropertyKey, Snapshot]> };

/**
 * Copy what the value holds, deep. A node the model holds twice is copied
 * once.
 */
export function snapshot(value: unknown, seen = new Map<unknown, Snapshot>()): Snapshot {
  if (value === null || (typeof value !== "object") || isOpaque(value)) {
    return { kind: "value", ref: value };
  }
  const known = seen.get(value);
  if (known !== undefined) {
    return known;
  }
  if (value instanceof Date) {
    const copy: Snapshot = { kind: "date", ref: value, time: value.getTime() };
    seen.set(value, copy);
    return copy;
  }
  // Outside the words of the validators: compared by what tells them apart.
  if (value instanceof RegExp) {
    const copy: Snapshot = { kind: "regexp", ref: value, source: value.source, flags: value.flags };
    seen.set(value, copy);
    return copy;
  }
  if (value instanceof Error) {
    const copy: Snapshot = { kind: "error", ref: value, value: toErrorValue(value) };
    seen.set(value, copy);
    return copy;
  }
  if (Array.isArray(value)) {
    const items: Snapshot[] = [];
    const copy: Snapshot = { kind: "array", ref: value, items };
    seen.set(value, copy);
    for (let i = 0; i < value.length; i++) {
      items.push(snapshot(value[i], seen));
    }
    return copy;
  }
  if (isMap(value)) {
    const entries: Array<[unknown, Snapshot]> = [];
    const copy: Snapshot = { kind: "map", ref: value, entries };
    seen.set(value, copy);
    value.forEach((item, key) => entries.push([key, snapshot(item, seen)]));
    return copy;
  }
  if (isSet(value)) {
    const items: Snapshot[] = [];
    const copy: Snapshot = { kind: "set", ref: value, items };
    seen.set(value, copy);
    value.forEach((item) => items.push(snapshot(item, seen)));
    return copy;
  }
  if (isBoxedObservable(value)) {
    // Filled once it is known: a box can hold what holds it.
    const copy = { kind: "box", ref: value } as Extract<Snapshot, { kind: "box" }>;
    seen.set(value, copy);
    copy.item = snapshot(value.get(), seen);
    return copy;
  }
  const entries: Array<[PropertyKey, Snapshot]> = [];
  const copy: Snapshot = { kind: "object", ref: value, proto: Object.getPrototypeOf(value), entries };
  seen.set(value, copy);
  fieldsOf(value).forEach(([key, field]) => entries.push([key, snapshot(field, seen)]));
  return copy;
}

/**
 * The fields of an object, those named by a symbol included, each read once.
 * A field which holds undefined is a field which is absent, as TypeScript
 * reads an optional field (decided by Daniel on 2026-12-09); null is a value.
 * An array is not a set of fields: its items all count, undefined ones too.
 */
function fieldsOf(value: object): Array<[PropertyKey, unknown]> {
  const keys: PropertyKey[] = Object.keys(value);
  return keys
    .concat(Object.getOwnPropertySymbols(value).filter((key) => Object.prototype.propertyIsEnumerable.call(value, key)))
    .map((key): [PropertyKey, unknown] => [key, (value as any)[key]])
    .filter(([, field]) => field !== undefined);
}

/**
 * What a comparison is told: the paths of the maps and sets whose order is
 * content, and whom to tell of a type the validators have no word for.
 */
export type Comparison = {
  ordered?: ReadonlySet<string>;
  tell?: (ignored: Ignored) => void;
  /** Where the compared node is in the model; the root when not given. */
  at?: string;
};

type Compare = {
  comparing: Map<Snapshot, Set<unknown>>;
  ordered: ReadonlySet<string>;
  tell: (ignored: Ignored) => void;
};

/**
 * Where a node is, written only when it is asked for.
 */
type Place = { parent: Place; key: unknown } | { base: string } | undefined;

function pathOf(place: Place): string {
  if (place === undefined) return "";
  if ("base" in place) return place.base;
  return toPath(pathOf(place.parent), place.key);
}

const NO_PATH: ReadonlySet<string> = new Set();

/**
 * Says whether the value holds what the snapshot held, by content.
 */
export function isSame(before: Snapshot, value: unknown, comparison: Comparison = {}): boolean {
  return isSameAt(before, value, comparison.at ? { base: comparison.at } : undefined, {
    comparing: new Map(),
    ordered: comparison.ordered ?? NO_PATH,
    tell: comparison.tell ?? (() => undefined),
  });
}

function isSameAt(before: Snapshot, value: unknown, place: Place, compare: Compare): boolean {
  if (before.kind === "value") {
    if (isOpaque(before.ref)) {
      compare.tell({ kind: "opaque", path: pathOf(place) });
    }
    return isSameValue(before.ref, value);
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  // A node which holds itself, somewhere down: what is being compared is
  // taken for the same until shown otherwise.
  const pairs = compare.comparing.get(before) ?? new Set<unknown>();
  if (pairs.has(value)) {
    return true;
  }
  pairs.add(value);
  compare.comparing.set(before, pairs);
  const same = isSameNode(before, value, place, compare);
  if (!same) {
    // The members of a set are tried against several: a pair found
    // different is not taken for the same later.
    pairs.delete(value);
  }
  return same;
}

function isOrdered(place: Place, compare: Compare): boolean {
  return compare.ordered.size > 0 && compare.ordered.has(pathOf(place));
}

function isSameNode(before: Exclude<Snapshot, { kind: "value" }>, value: object, place: Place, compare: Compare): boolean {
  const at = (key: unknown): Place => ({ parent: place, key });
  switch (before.kind) {
    case "date":
      return value instanceof Date && value.getTime() === before.time;
    // A native one has no place in a model: compared as its typed value
    // (values.ts), and said.
    case "regexp":
      compare.tell({ kind: "outsideVocabulary", path: pathOf(place), type: "RegExp" });
      return value instanceof RegExp && comparer.structural(toRegexValue(value), toRegexValue(before.ref));
    case "error":
      compare.tell({ kind: "outsideVocabulary", path: pathOf(place), type: "Error" });
      return value instanceof Error && isSameError(value, before);
    case "box":
      return isBoxedObservable(value) && isSameAt(before.item, value.get(), place, compare);
    case "array": {
      if (!Array.isArray(value) || value.length !== before.items.length) {
        return false;
      }
      return before.items.every((item, i) => isSameAt(item, value[i], at(i), compare));
    }
    case "map": {
      if (!isMap(value) || value.size !== before.entries.length) {
        return false;
      }
      if (isOrdered(place, compare) && !isSameOrder(before.entries.map(([key]) => key), Array.from(value.keys()))) {
        return false;
      }
      return before.entries.every(([key, item]) => value.has(key) && isSameAt(item, value.get(key), at(key), compare));
    }
    case "set": {
      if (!isSet(value) || value.size !== before.items.length) {
        return false;
      }
      const members = Array.from(value.values());
      if (isOrdered(place, compare)) {
        return before.items.every((item, i) => isSameAt(item, members[i], at(i), compare));
      }
      return matchMembers(before.items, members, (item, member) => isSameAt(item, member, at("*"), compare)) !== undefined;
    }
    case "object": {
      if (Array.isArray(value) || isMap(value) || isSet(value) || value instanceof Date || isBoxedObservable(value)) {
        return false;
      }
      if (Object.getPrototypeOf(value) !== before.proto) {
        return false;
      }
      const fields = new Map(fieldsOf(value));
      if (fields.size !== before.entries.length) {
        return false;
      }
      return before.entries.every(
        ([key, item]) => fields.has(key) && isSameAt(item, fields.get(key), at(key), compare)
      );
    }
  }
}

/**
 * Two values the same, as === tells them (0 is -0), NaN being NaN.
 */
function isSameValue(one: unknown, other: unknown): boolean {
  return one === other || (one !== one && other !== other);
}

/**
 * Pair each member the snapshot held with a member of the set, by content: the
 * very same first, then any member left with the same content. Undefined when
 * one has none.
 */
function matchMembers(
  items: Snapshot[],
  members: unknown[],
  same: (item: Snapshot, member: unknown) => boolean = (item, member) => isSame(item, member)
): unknown[] | undefined {
  const used = new Set<number>();
  const matched: unknown[] = [];
  for (const item of items) {
    let at = members.findIndex((member, i) => !used.has(i) && member === item.ref && same(item, member));
    if (at === -1) {
      at = members.findIndex((member, i) => !used.has(i) && same(item, member));
    }
    if (at === -1) {
      return undefined;
    }
    used.add(at);
    matched.push(members[at]);
  }
  return matched;
}

/**
 * What the comparison ignored, and the model was given back: the keys of an
 * object or of a map, or the members of a set, put in another order; a zero
 * whose sign changed. Or what it met which the validators have no word for.
 */
export type Ignored = ProposalWarning;

/**
 * What the comparison ignored between the snapshot and the value, said and
 * not written: the order of the keys of an object, of the entries of a map
 * or the members of a set not declared ordered, the sign of a zero. Nothing
 * is written: the model keeps what it had, as only what differs is reported.
 */
export function tellIgnored(before: Snapshot, value: unknown, comparison: Comparison = {}): void {
  const tell = comparison.tell ?? (() => undefined);
  const ordered = comparison.ordered ?? NO_PATH;
  const seen = new Set<unknown>();
  const walk = (snap: Snapshot, node: unknown, path: string): void => {
    if (snap.kind === "value") {
      if (snap.ref === node && !Object.is(snap.ref, node)) tell({ kind: "zeroSign", path });
      return;
    }
    if (node === null || typeof node !== "object" || seen.has(node)) return;
    seen.add(node);
    switch (snap.kind) {
      case "box":
        if (isBoxedObservable(node)) walk(snap.item, node.get(), path);
        return;
      case "array": {
        // Items compared one by one only when no item came in or went out.
        if (!Array.isArray(node) || node.length !== snap.items.length) return;
        snap.items.forEach((item, i) => walk(item, node[i], toPath(path, i)));
        return;
      }
      case "map": {
        if (!isMap(node)) return;
        snap.entries.forEach(([key, item]) => node.has(key) && walk(item, node.get(key), toPath(path, key)));
        const common = snap.entries.map(([key]) => key).filter((key) => node.has(key));
        const order = Array.from(node.keys()).filter((key) => common.includes(key));
        if (!ordered.has(path) && !isSameOrder(common, order)) tell({ kind: "keyOrder", path });
        return;
      }
      case "set": {
        if (!isSet(node) || ordered.has(path)) return;
        const members = Array.from(node.values());
        const matched = matchMembers(snap.items, members);
        if (matched !== undefined && !isSameOrder(matched, members)) tell({ kind: "memberOrder", path });
        return;
      }
      case "object": {
        if (Array.isArray(node) || isMap(node) || isSet(node)) return;
        const fields = new Map(fieldsOf(node));
        snap.entries.forEach(([key, item]) => fields.has(key) && walk(item, fields.get(key), toPath(path, key)));
        const common = snap.entries.map(([key]) => key).filter((key) => fields.has(key));
        const order = Array.from(fields.keys()).filter((key) => common.includes(key));
        if (!isSameOrder(common, order)) tell({ kind: "keyOrder", path });
        return;
      }
      default:
        return;
    }
  };
  walk(before, value, comparison.at ?? "");
}

/**
 * The value holds what the snapshot held: give the model back what a reader
 * found in it. Each node the snapshot held is put back where a copy of the
 * same content took its place (unless it was written since: then the copy
 * stays), each zero with the sign it had, the keys of each object and map
 * and the members of each set in the order they had. Whoever held a node of
 * the model holds it still, and reads it as it was. What was ignored is told.
 */
export function keepNodes(before: Snapshot, value: unknown, comparison: Comparison = {}): void {
  keepNodesAt(before, value, "", {
    tell: comparison.tell ?? (() => undefined),
    ordered: comparison.ordered ?? NO_PATH,
    done: new Set<unknown>(),
  });
}

type Walk = { tell: (ignored: Ignored) => void; ordered: ReadonlySet<string>; done: Set<unknown> };

/**
 * Make the node read as the snapshot: the node it was, or a copy which stays.
 */
function keepNodesAt(before: Snapshot, node: unknown, path: string, walk: Walk): void {
  if (
    before.kind === "value" ||
    before.kind === "date" ||
    before.kind === "regexp" ||
    before.kind === "error" ||
    walk.done.has(node)
  ) {
    return;
  }
  walk.done.add(node);
  switch (before.kind) {
    case "array": {
      const array = node as unknown[];
      before.items.forEach((item, i) =>
        putBack(item, array[i], (ref) => (array[i] = ref), toPath(path, i), walk)
      );
      return;
    }
    case "map": {
      const map = node as Map<unknown, unknown>;
      before.entries.forEach(([key, item]) =>
        putBack(item, map.get(key), (ref) => map.set(key, ref), toPath(path, key), walk)
      );
      const keys = before.entries.map(([key]) => key);
      if (!isSameOrder(keys, Array.from(map.keys()))) {
        keys.forEach((key) => {
          const item = map.get(key);
          map.delete(key);
          map.set(key, item);
        });
        walk.tell({ kind: "keyOrder", path });
      }
      return;
    }
    case "set": {
      keepMembers(before, node as Set<unknown>, path, walk);
      return;
    }
    case "box": {
      const box = node as IObservableValue<unknown>;
      putBack(before.item, box.get(), (ref) => box.set(ref), path, walk);
      return;
    }
    case "object": {
      const object = node as Record<PropertyKey, unknown>;
      before.entries.forEach(([key, item]) =>
        putBack(item, object[key], (ref) => (object[key] = ref), toPath(path, key), walk)
      );
      keepOrder(before, object, path, walk);
      return;
    }
  }
}

/**
 * A set has no place to put a member back at: when a member was replaced by
 * a copy, or the members came in another order, it is filled again with the
 * members it had, in the order it had them.
 */
function keepMembers(before: Extract<Snapshot, { kind: "set" }>, set: Set<unknown>, path: string, walk: Walk): void {
  const members = Array.from(set.values());
  // Declared ordered, the members are already in their order, one by one.
  const matched = walk.ordered.has(path) ? members : matchMembers(before.items, members);
  if (matched === undefined) {
    return;
  }
  const isReordered = !isSameOrder(matched, members);
  const chosen = before.items.map((item, i) => {
    const member = matched[i];
    if (item.kind === "value" || member === item.ref || !isSame(item, item.ref)) {
      return member;
    }
    // The copy is dropped: what it held in another order or sign is said.
    keepNodesAt(item, member, toPath(path, i), walk);
    return item.ref;
  });
  if (isReordered || chosen.some((member, i) => member !== members[i])) {
    set.clear();
    chosen.forEach((member) => set.add(member));
  }
  if (isReordered) {
    walk.tell({ kind: "memberOrder", path });
  }
  before.items.forEach((item, i) => keepNodesAt(item, chosen[i], toPath(path, i), walk));
}

/**
 * Give an object the order of keys it had. Only an object written as data:
 * the fields of an instance of a class are its own business.
 */
function keepOrder(before: Extract<Snapshot, { kind: "object" }>, object: Record<PropertyKey, unknown>, path: string, walk: Walk): void {
  const keys = before.entries.map(([key]) => key);
  if (isSameOrder(keys, fieldsOf(object).map(([key]) => key))) {
    return;
  }
  if (before.proto !== Object.prototype && before.proto !== null) {
    return;
  }
  // Taken out and put back in the order they had: the others, should there
  // be any (a field which holds undefined), come first.
  keys.forEach((key) => {
    const field = object[key];
    if (isObservableObject(object)) {
      removeField(object, key as string);
      setField(object, key as string, field);
    } else {
      delete object[key];
      object[key] = field;
    }
  });
  walk.tell({ kind: "keyOrder", path });
}

function putBack(before: Snapshot, value: unknown, put: (ref: unknown) => void, path: string, walk: Walk): void {
  if (before.kind === "value") {
    // The same zero, with another sign: the one it had is put back.
    if (!Object.is(before.ref, value) && before.ref === value) {
      put(before.ref);
      walk.tell({ kind: "zeroSign", path });
    }
    return;
  }
  if (before.ref === value) {
    keepNodesAt(before, value, path, walk);
    return;
  }
  // The node taken out may have been written since: then the copy, which
  // holds what it held, stays, and is made to read as it did.
  if (!isSame(before, before.ref)) {
    keepNodesAt(before, value, path, walk);
    return;
  }
  // The copy is dropped: what it held in another order or sign is said.
  keepNodesAt(before, value, path, walk);
  put(before.ref);
  // The node put back may hold copies too: a node the copy and it share.
  keepNodesAt(before, before.ref, path, walk);
}

/**
 * Whether two lists hold the same in the same order.
 */
function isSameOrder(one: unknown[], other: unknown[]): boolean {
  return one.length === other.length && one.every((item, i) => item === other[i]);
}

/**
 * A path in the model, as a JSON pointer writes it.
 */
function toPath(path: string, key: unknown): string {
  return `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
}

function isMap(value: unknown): value is Map<unknown, unknown> {
  return value instanceof Map || isObservableMap(value);
}

function isSet(value: unknown): value is Set<unknown> {
  return value instanceof Set || isObservableSet(value);
}
