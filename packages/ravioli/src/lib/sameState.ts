import { IObservableValue, isBoxedObservable, isObservableMap, isObservableSet } from "mobx";

/**
 * What the model held before a step, deep: each node with the content it had
 * and the reference it was. It tells whether the acceptors changed anything,
 * by content alone, and lets the nodes the acceptors replaced by copies of
 * the same content be put back.
 *
 * The content is compared item by item, at every level, in the order a reader
 * finds it: the items of an array, the keys of an object, the entries of a
 * map, the members of a set. Whatever reads the model after a proposal which
 * changed nothing reads what it read before, in the same order. A new
 * reference to the same content is not a change.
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
    return Object.is(before.ref, value);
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
  return isSameNode(before, value, comparing);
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
      const entries = Array.from(value.entries());
      return before.entries.every(
        ([key, item], i) => isSameKey(key, entries[i][0]) && isSame(item, entries[i][1], comparing)
      );
    }
    case "set": {
      if (!isSet(value) || value.size !== before.items.length) {
        return false;
      }
      const members = Array.from(value.values());
      return before.items.every((item, i) => isSame(item, members[i], comparing));
    }
    case "object": {
      if (Array.isArray(value) || isMap(value) || isSet(value) || value instanceof Date || isBoxedObservable(value)) {
        return false;
      }
      if (Object.getPrototypeOf(value) !== before.proto) {
        return false;
      }
      const fields = fieldsOf(value);
      if (fields.length !== before.entries.length) {
        return false;
      }
      return before.entries.every(
        ([key, item], i) => fields[i][0] === key && isSame(item, fields[i][1], comparing)
      );
    }
  }
}

/**
 * How a map tells its keys apart: by reference, NaN being NaN.
 */
function isSameKey(one: unknown, other: unknown): boolean {
  return one === other || (one !== one && other !== other);
}

/**
 * The value holds what the snapshot held: put back each node the snapshot
 * held where a copy of the same content took its place. Whoever held a node
 * of the model holds it still.
 */
export function keepNodes(before: Snapshot, value: unknown, done = new Set<Snapshot>()): void {
  if (before.kind === "value" || before.kind === "date" || before.ref !== value || done.has(before)) {
    return;
  }
  done.add(before);
  switch (before.kind) {
    case "array": {
      const array = value as unknown[];
      before.items.forEach((item, i) => putBack(item, array[i], (ref) => (array[i] = ref), done));
      return;
    }
    case "map": {
      const map = value as Map<unknown, unknown>;
      before.entries.forEach(([key, item]) => putBack(item, map.get(key), (ref) => map.set(key, ref), done));
      return;
    }
    case "set": {
      const set = value as Set<unknown>;
      const members = Array.from(set.values());
      if (before.items.every((item, i) => item.ref === members[i])) {
        before.items.forEach((item) => keepNodes(item, item.ref, done));
        return;
      }
      // A set has no place to put a member back at: it is filled again,
      // in the same order.
      if (!before.items.every((item) => isSame(item, item.ref))) {
        return;
      }
      set.clear();
      before.items.forEach((item) => set.add(item.ref));
      before.items.forEach((item) => keepNodes(item, item.ref, done));
      return;
    }
    case "box": {
      const box = value as IObservableValue<unknown>;
      putBack(before.item, box.get(), (ref) => box.set(ref), done);
      return;
    }
    case "object": {
      const object = value as Record<PropertyKey, unknown>;
      before.entries.forEach(([key, item]) =>
        putBack(item, object[key], (ref) => (object[key] = ref), done)
      );
      return;
    }
  }
}

function putBack(before: Snapshot, value: unknown, put: (ref: unknown) => void, done: Set<Snapshot>): void {
  if (before.kind === "value") {
    return;
  }
  if (before.ref !== value) {
    // The node taken out may have been written since: then the copy, which
    // holds what it held, stays.
    if (!isSame(before, before.ref)) {
      return;
    }
    put(before.ref);
  }
  // The node put back may hold copies too: a node the copy and it share.
  keepNodes(before, before.ref, done);
}

function isMap(value: unknown): value is Map<unknown, unknown> {
  return value instanceof Map || isObservableMap(value);
}

function isSet(value: unknown): value is Set<unknown> {
  return value instanceof Set || isObservableSet(value);
}
