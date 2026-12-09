import {
  IObservableValue,
  isBoxedObservable,
  isObservableMap,
  isObservableObject,
  isObservableSet,
  remove as removeField,
  set as setField,
} from "mobx";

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
 *   whatever their order, as TLA+ and Z3 have none;
 * - a field which holds undefined is a field which is absent; null is a value;
 * - values as === tells them, 0 being -0, and NaN being NaN.
 * A new reference to the same content is not a change.
 */
export type Snapshot =
  | { kind: "value"; ref: unknown }
  | { kind: "date"; ref: Date; time: number }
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
  if (value === null || (typeof value !== "object")) {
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
 * Says whether the value holds what the snapshot held, by content.
 */
export function isSame(before: Snapshot, value: unknown, comparing = new Map<Snapshot, Set<unknown>>()): boolean {
  if (before.kind === "value") {
    return isSameValue(before.ref, value);
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  // A node which holds itself, somewhere down: what is being compared is
  // taken for the same until shown otherwise.
  const pairs = comparing.get(before) ?? new Set<unknown>();
  if (pairs.has(value)) {
    return true;
  }
  pairs.add(value);
  comparing.set(before, pairs);
  const same = isSameNode(before, value, comparing);
  if (!same) {
    // The members of a set are tried against several: a pair found
    // different is not taken for the same later.
    pairs.delete(value);
  }
  return same;
}

function isSameNode(before: Exclude<Snapshot, { kind: "value" }>, value: object, comparing: Map<Snapshot, Set<unknown>>): boolean {
  switch (before.kind) {
    case "date":
      return value instanceof Date && value.getTime() === before.time;
    case "box":
      return isBoxedObservable(value) && isSame(before.item, value.get(), comparing);
    case "array": {
      if (!Array.isArray(value) || value.length !== before.items.length) {
        return false;
      }
      return before.items.every((item, i) => isSame(item, value[i], comparing));
    }
    case "map": {
      if (!isMap(value) || value.size !== before.entries.length) {
        return false;
      }
      return before.entries.every(([key, item]) => value.has(key) && isSame(item, value.get(key), comparing));
    }
    case "set": {
      if (!isSet(value) || value.size !== before.items.length) {
        return false;
      }
      return matchMembers(before.items, Array.from(value.values()), comparing) !== undefined;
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
        ([key, item]) => fields.has(key) && isSame(item, fields.get(key), comparing)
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
function matchMembers(items: Snapshot[], members: unknown[], comparing = new Map<Snapshot, Set<unknown>>()): unknown[] | undefined {
  const used = new Set<number>();
  const matched: unknown[] = [];
  for (const item of items) {
    let at = members.findIndex((member, i) => !used.has(i) && member === item.ref && isSame(item, member, comparing));
    if (at === -1) {
      at = members.findIndex((member, i) => !used.has(i) && isSame(item, member, comparing));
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
 * whose sign changed.
 */
export type Ignored = { kind: "keyOrder" | "memberOrder" | "zeroSign"; path: string };

/**
 * The value holds what the snapshot held: give the model back what a reader
 * found in it. Each node the snapshot held is put back where a copy of the
 * same content took its place (unless it was written since: then the copy
 * stays), each zero with the sign it had, the keys of each object and map
 * and the members of each set in the order they had. Whoever held a node of
 * the model holds it still, and reads it as it was. What was ignored is told.
 */
export function keepNodes(before: Snapshot, value: unknown, tell: (ignored: Ignored) => void = () => undefined): void {
  keepNodesAt(before, value, "", { tell, done: new Set<unknown>() });
}

type Walk = { tell: (ignored: Ignored) => void; done: Set<unknown> };

/**
 * Make the node read as the snapshot: the node it was, or a copy which stays.
 */
function keepNodesAt(before: Snapshot, node: unknown, path: string, walk: Walk): void {
  if (before.kind === "value" || before.kind === "date" || walk.done.has(node)) {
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
  const matched = matchMembers(before.items, members);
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
