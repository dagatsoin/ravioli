import {
  getAtom,
  isBoxedObservable,
  isComputedProp,
  isObservable,
  isObservableArray,
  isObservableMap,
  isObservableObject,
  isObservableSet,
  observable,
} from "mobx";
import { Comparison, Snapshot, isOpaque, isSame } from "./sameState";

/**
 * The draft of a step (decided by Daniel on 2026-12-09, a quick fix): a plain
 * copy of the model, which MobX does not see. The acceptors write in it and
 * take back as they like; then only what differs is reported in the model.
 *
 * `origin` tells, for each node of the draft which is a copy, the node of the
 * model it is a copy of: what the report writes in place, or puts back where
 * an acceptor moved it.
 */
export type Draft = { root: unknown; origin: Map<object, object>; copies: Map<unknown, unknown> };

/**
 * What a payload is for the acceptors which write in the draft: a node of the
 * model it holds is the copy the draft holds of it, so that `includes`,
 * `indexOf`, `remove`, `has`, `delete` and `===` find it, as they found the
 * node in the model in 1.8. The payload given is left as it is: a list or an
 * object of it which holds a node of the model is given anew.
 */
export function inDraft(draft: Draft, value: unknown, seen = new Map<unknown, unknown>()): unknown {
  if (value === null || typeof value !== "object") return value;
  if (draft.copies.has(value)) return draft.copies.get(value);
  if (seen.has(value)) return seen.get(value);
  if (isObservable(value)) return value;
  if (Array.isArray(value)) {
    // By index: a sparse array keeps its holes.
    const made: unknown[] = new Array(value.length);
    seen.set(value, made);
    let isSameAll = true;
    for (let i = 0; i < value.length; i++) {
      if (!(i in value)) continue;
      made[i] = inDraft(draft, value[i], seen);
      isSameAll = isSameAll && made[i] === value[i];
    }
    return keepIfSame(value, made, isSameAll, seen);
  }
  if (value instanceof Map) {
    const made = new Map<unknown, unknown>();
    seen.set(value, made);
    value.forEach((item, key) => made.set(key, inDraft(draft, item, seen)));
    return keepIfSame(value, made, Array.from(value.entries()).every(([key, item]) => made.get(key) === item), seen);
  }
  if (value instanceof Set) {
    const members = Array.from(value.values());
    const translated = members.map((item) => inDraft(draft, item, seen));
    const made = new Set<unknown>(translated);
    return keepIfSame(value, made, translated.every((item, i) => item === members[i]), seen);
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  const made: Record<PropertyKey, unknown> = Object.create(proto);
  seen.set(value, made);
  const fields = fieldsOf(value);
  fields.forEach(([key, item]) => (made[key as string] = inDraft(draft, item, seen)));
  return keepIfSame(value, made, fields.every(([key, item]) => made[key as string] === item), seen);
}

function keepIfSame(value: unknown, made: unknown, isSameAll: boolean, seen: Map<unknown, unknown>): unknown {
  if (!isSameAll) return made;
  seen.set(value, value);
  return value;
}

/**
 * A plain copy of the model. Two places which hold one node in the model hold
 * one copy in the draft. Kept: the class of an object, the computed values of
 * MobX (a getter which reads the draft), Map, Set, Date, RegExp, Error, and a
 * boxed value as a box of its own. A function and the key of a map are not
 * copied.
 */
export function toDraft(model: unknown): Draft {
  const origin = new Map<object, object>();
  const copies = new Map<unknown, unknown>();
  const copy = (value: unknown): unknown => {
    // An instance of a class MobX does not observe is shared, not copied:
    // a copy would lose its private fields.
    if (value === null || typeof value !== "object" || isOpaque(value)) {
      return value;
    }
    if (copies.has(value)) {
      return copies.get(value);
    }
    const made = shell(value);
    copies.set(value, made);
    origin.set(made as object, value as object);
    fill(value, made, copy);
    return made;
  };
  return { root: copy(model), origin, copies };
}

/**
 * An empty node of the kind of the value.
 */
function shell(value: object): unknown {
  if (value instanceof Date) return new Date(value.getTime());
  if (value instanceof RegExp) return new RegExp(value.source, value.flags);
  // Deep, as a box of the model: what is put in it is made observable, should
  // the box itself be given to the model.
  if (isBoxedObservable(value)) return observable.box(undefined);
  if (Array.isArray(value)) return withMethods([], ARRAY_METHODS);
  if (value instanceof Map || isObservableMap(value)) return withMethods(new Map(), MAP_METHODS);
  if (value instanceof Set || isObservableSet(value)) return withMethods(new Set(), SET_METHODS);
  const proto = Object.getPrototypeOf(value);
  // An observable object written as data has the prototype of an object.
  return Object.create(isObservableObject(value) && proto === null ? Object.prototype : proto);
}

/**
 * What an observable array, map or set of MobX has and a plain one has not:
 * an acceptor written for the model calls it on the draft all the same.
 */
const ARRAY_METHODS: Record<string, (this: any, ...args: any[]) => unknown> = {
  replace(items: unknown[]) {
    return this.splice(0, this.length, ...items);
  },
  clear() {
    return this.splice(0, this.length);
  },
  remove(item: unknown) {
    const at = this.indexOf(item);
    if (at === -1) return false;
    this.splice(at, 1);
    return true;
  },
  spliceWithArray(start: number, count?: number, items: unknown[] = []) {
    return this.splice(start, count ?? this.length - start, ...items);
  },
};

function entriesOf(values: any): Array<[unknown, unknown]> {
  if (values instanceof Map || isObservableMap(values)) return Array.from(values.entries());
  if (Array.isArray(values)) return values;
  return Object.keys(values ?? {}).map((key) => [key, values[key]]);
}

const MAP_METHODS: Record<string, (this: any, ...args: any[]) => unknown> = {
  merge(values: unknown) {
    entriesOf(values).forEach(([key, item]) => this.set(key, item));
    return this;
  },
  replace(values: unknown) {
    const entries = entriesOf(values);
    this.clear();
    entries.forEach(([key, item]) => this.set(key, item));
    return this;
  },
};

const SET_METHODS: Record<string, (this: any, ...args: any[]) => unknown> = {
  replace(values: Iterable<unknown>) {
    const members = Array.from(values);
    this.clear();
    members.forEach((member) => this.add(member));
    return this;
  },
};

function withMethods<T extends object>(made: T, methods: Record<string, (...args: any[]) => unknown>): T {
  Object.keys(methods).forEach((name) =>
    Object.defineProperty(made, name, { value: methods[name], configurable: true, writable: true, enumerable: false })
  );
  return made;
}

function fill(value: any, made: any, copy: (value: unknown) => unknown): void {
  if (value instanceof Date || value instanceof RegExp) {
    return;
  }
  if (isBoxedObservable(value)) {
    made.set(copy(value.get()));
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) made.push(copy(value[i]));
    return;
  }
  if (value instanceof Map || isObservableMap(value)) {
    value.forEach((item: unknown, key: unknown) => made.set(key, copy(item)));
    return;
  }
  if (value instanceof Set || isObservableSet(value)) {
    value.forEach((item: unknown) => made.add(copy(item)));
    return;
  }
  if (value instanceof Error) {
    // Its message, its stack: own fields, not enumerable, some of them read
    // through an accessor. Copied as values.
    Object.getOwnPropertyNames(value).forEach((key) =>
      Object.defineProperty(made, key, {
        value: (value as any)[key],
        writable: true,
        configurable: true,
        enumerable: Object.prototype.propertyIsEnumerable.call(value, key),
      })
    );
  }
  const keys: PropertyKey[] = Object.keys(value);
  keys
    .concat(Object.getOwnPropertySymbols(value).filter((key) => Object.prototype.propertyIsEnumerable.call(value, key)))
    .forEach((key) => (made[key] = copy(value[key])));
  if (isObservableObject(value)) {
    // A computed value of MobX reads the draft, as it reads the model. Found
    // by the public API only, which the production build of MobX keeps:
    // the keys of the object, isComputedProp, getAtom, and the derivation
    // of a computed value, which MobX keeps unminified (MST reads it).
    Reflect.ownKeys(value)
      .filter((key) => typeof key === "string" && isComputed(value, key))
      .forEach((key) => {
        const atom = getAtom(value, key as string) as unknown as Record<string, unknown> & { derivation?: () => unknown };
        const derivation = atom.derivation;
        if (typeof derivation !== "function") return;
        const setter = setterOf(atom);
        Object.defineProperty(made, key, {
          configurable: true,
          enumerable: false,
          get() {
            return derivation.call(made);
          },
          set(next: unknown) {
            if (setter === undefined) {
              throw new TypeError(`[RAVIOLI] ${String(key)} is a computed value without a setter: it can not be written.`);
            }
            setter.call(made, next);
          },
        });
      });
  }
}

/**
 * The setter a computed value was given, as MobX holds it: an action which
 * runs it on the object it is called on, so on the draft. MobX gives no name
 * for it which its production build keeps: it is the one function of the
 * computed value besides its derivation and its comparer (which takes two
 * values). None, when the computed value has no setter.
 */
function setterOf(atom: Record<string, unknown> & { derivation?: unknown }): ((value: unknown) => void) | undefined {
  const found = Object.keys(atom)
    .map((name) => atom[name])
    .filter(
      (field): field is (value: unknown) => void =>
        typeof field === "function" && field !== atom.derivation && field.length !== 2
    );
  return found.length === 1 ? found[0] : undefined;
}

/**
 * Whether a field of an observable object is a computed value. MobX refuses
 * to say for some keys (the empty one): not one.
 */
function isComputed(value: object, key: string): boolean {
  try {
    return isComputedProp(value, key);
  } catch {
    return false;
  }
}

/**
 * Write in the model what differs in the draft, and nothing else. A node of
 * the model whose copy the draft holds at the same place is written in
 * place: it keeps its reference. A node the draft moved, or holds twice, is
 * put where the draft has it. A node the acceptors made is given as it is: a
 * replacement stays a replacement. A node MobX does not observe (an instance
 * of a class, a Date) is not written in place: it is replaced by its copy.
 *
 * `nodes` tells the snapshot of each node of the model before the step:
 * what is the same is not written.
 */
export function report(
  model: unknown,
  draft: Draft,
  nodes: Map<unknown, Snapshot>,
  comparison: Comparison
): void {
  new Report(draft, nodes, comparison).into(model, draft.root, "");
}

class Report {
  private done = new Set<object>();
  private ordered: ReadonlySet<string>;
  constructor(private draft: Draft, private nodes: Map<unknown, Snapshot>, private comparison: Comparison) {
    this.ordered = comparison.ordered ?? new Set();
  }

  /**
   * Whether the node of the model holds what the draft holds there.
   */
  private isSame(node: unknown, copy: unknown, path: string): boolean {
    const before = this.nodes.get(node);
    if (before === undefined) {
      return node === null || typeof node !== "object"
        ? node === copy || (node !== node && copy !== copy)
        : false;
    }
    return isSame(before, copy, { ordered: this.ordered, at: path });
  }

  /**
   * What to put at a place of the model, for what the draft holds there.
   */
  private toValue(copy: unknown, path: string): unknown {
    if (copy === null || typeof copy !== "object") {
      return copy;
    }
    const node = this.draft.origin.get(copy);
    if (node !== undefined && isWrittenInPlace(node)) {
      this.into(node, copy, path);
      return node;
    }
    if (node !== undefined && this.nodes.has(node) && this.isSame(node, copy, path)) {
      return node;
    }
    // Made by the acceptors, or a node MobX does not observe: given anew,
    // with the nodes of the model it holds in it.
    return this.give(copy, path);
  }

  /**
   * What a node of the draft becomes in the model: a new node, which holds
   * the node of the model where the draft holds a copy of one. The draft is
   * left as it is: whoever kept one of its nodes holds no node of the model.
   * A node which holds nothing of the model is given as it is.
   */
  private given = new Map<object, unknown>();
  private give(copy: any, path: string): unknown {
    if (this.given.has(copy)) return this.given.get(copy);
    if (copy instanceof Date || copy instanceof RegExp || copy instanceof Error || isOpaque(copy)) return copy;
    if (isBoxedObservable(copy)) {
      const box = observable.box<unknown>(undefined);
      this.given.set(copy, box);
      box.set(this.toValue(copy.get(), path));
      return box;
    }
    if (Array.isArray(copy)) {
      // By index, not forEach: a sparse array keeps its length and its holes.
      const made: unknown[] = new Array(copy.length);
      this.given.set(copy, made);
      for (let i = 0; i < copy.length; i++) {
        if (i in copy) made[i] = this.toValue(copy[i], toPath(path, i));
      }
      return made;
    }
    if (copy instanceof Map || isObservableMap(copy)) {
      const made = new Map<unknown, unknown>();
      this.given.set(copy, made);
      copy.forEach((item: unknown, key: unknown) => made.set(key, this.toValue(item, toPath(path, key))));
      return made;
    }
    if (copy instanceof Set || isObservableSet(copy)) {
      const made = new Set<unknown>();
      this.given.set(copy, made);
      Array.from(copy.values()).forEach((item, i) => made.add(this.toValue(item, toPath(path, i))));
      return made;
    }
    if (isObservableObject(copy)) {
      // Made observable by the acceptors (a class whose constructor does it):
      // kept, and what it holds put right in it. Nobody observes it yet.
      this.given.set(copy, copy);
      fieldsOf(copy).forEach(([key, item]) => {
        const value = this.toValue(item, toPath(path, key));
        if (value !== item) copy[key] = value;
      });
      return copy;
    }
    const fields = fieldsOf(copy);
    const values = fields.map(([key, item]) => [key, this.toValue(item, toPath(path, key))] as const);
    if (values.every(([, value], i) => value === fields[i][1])) {
      // Nothing of the model in it: given as it is (a field may have a
      // getter only).
      this.given.set(copy, copy);
      return copy;
    }
    const made = Object.create(Object.getPrototypeOf(copy));
    this.given.set(copy, made);
    values.forEach(([key, value]) => (made[key] = value));
    return made;
  }

  /**
   * Write in place, in a node of the model, what differs in its copy.
   */
  into(node: any, copy: any, path: string): void {
    if (this.done.has(node)) return;
    this.done.add(node);
    if (isBoxedObservable(node)) {
      if (!this.isSame(node.get(), copy.get(), path)) node.set(this.toValue(copy.get(), path));
    } else if (isObservableArray(node)) {
      this.intoArray(node, copy, path);
    } else if (isObservableMap(node)) {
      this.intoMap(node, copy, path);
    } else if (isObservableSet(node)) {
      this.intoSet(node, copy, path);
    } else {
      this.intoObject(node, copy, path);
    }
  }

  private intoObject(node: any, copy: any, path: string): void {
    const fields = new Map(fieldsOf(copy));
    fieldsOf(node).forEach(([key]) => {
      if (fields.has(key)) {
        return;
      }
      // Left with undefined in the draft: written so, as a field a class
      // declares can not be deleted. Taken out of the draft: deleted, unless
      // the object does not let it go (a field MobX gave to an instance of a
      // class): then it holds undefined, which reads as absent. MobX's remove
      // there throws in development and breaks the instance in production.
      // Written as an acceptor of 1.8 wrote in the model, with = and delete:
      // on an observable object made by observable() MobX hears them through
      // its proxy; on an instance of a class, a field MobX was not told of
      // stays unobserved, as it was.
      const held = Object.getOwnPropertyDescriptor(node, key);
      if (Object.prototype.hasOwnProperty.call(copy, key) || (held !== undefined && !held.configurable)) {
        node[key] = undefined;
      } else {
        delete node[key];
      }
    });
    fields.forEach((item, key) => {
      const at = toPath(path, key);
      const held = node[key];
      if (this.isSame(held, item, at) && !this.isMoved(held, item)) {
        return;
      }
      const value = this.toValue(item, at);
      if (value !== held) {
        node[key] = value;
      }
    });
  }

  /**
   * The draft holds there a node of the model other than the one which is
   * there, of the same content: an alias the acceptors made.
   */
  private isMoved(held: unknown, item: unknown): boolean {
    if (item === null || typeof item !== "object") return false;
    const node = this.draft.origin.get(item);
    return node !== undefined && node !== held && isWrittenInPlace(node);
  }

  /**
   * An array keeps what it starts and ends with: only the middle is
   * spliced. A shift removes one item; the items which stay keep their
   * node. When as many items come in as go out, each is written at its
   * index.
   */
  private intoArray(node: any[], copy: unknown[], path: string): void {
    const isKept = (at: number, from: number) => {
      const held = node[at];
      const item = copy[from];
      if (held === null || typeof held !== "object") return this.isSame(held, item, toPath(path, from));
      return this.draft.origin.get(item as object) === held;
    };
    let start = 0;
    while (start < node.length && start < copy.length && isKept(start, start)) start++;
    let end = 0;
    while (
      end < node.length - start &&
      end < copy.length - start &&
      isKept(node.length - 1 - end, copy.length - 1 - end)
    ) end++;
    // What is kept is written in place, should it have changed.
    for (let i = 0; i < start; i++) this.keep(node[i], copy[i], toPath(path, i));
    for (let k = 0; k < end; k++) {
      this.keep(node[node.length - 1 - k], copy[copy.length - 1 - k], toPath(path, copy.length - 1 - k));
    }
    const removed = node.length - start - end;
    const added = copy.slice(start, copy.length - end).map((item, i) => this.toValue(item, toPath(path, start + i)));
    if (removed === added.length) {
      added.forEach((item, i) => {
        if (node[start + i] !== item) node[start + i] = item;
      });
    } else {
      node.splice(start, removed, ...added);
    }
  }

  private keep(held: unknown, item: unknown, path: string): void {
    if (held !== null && typeof held === "object" && isWrittenInPlace(held)) {
      this.into(held, item, path);
    }
  }

  private intoMap(node: Map<unknown, unknown>, copy: Map<unknown, unknown>, path: string): void {
    Array.from(node.keys()).forEach((key) => {
      if (!copy.has(key)) node.delete(key);
    });
    copy.forEach((item, key) => {
      const at = toPath(path, key);
      if (node.has(key)) {
        const held = node.get(key);
        if (this.isSame(held, item, at) && !this.isMoved(held, item)) {
          return;
        }
        const value = this.toValue(item, at);
        if (value !== held) node.set(key, value);
      } else {
        node.set(key, this.toValue(item, at));
      }
    });
    if (this.ordered.has(path)) {
      const order = Array.from(copy.keys());
      if (!order.every((key, i) => Array.from(node.keys())[i] === key)) {
        order.forEach((key) => {
          const item = node.get(key);
          node.delete(key);
          node.set(key, item);
        });
      }
    }
  }

  private intoSet(node: Set<unknown>, copy: Set<unknown>, path: string): void {
    const members = Array.from(node.values());
    const kept = new Set<unknown>();
    const wanted: unknown[] = [];
    Array.from(copy.values()).forEach((item, i) => {
      const at = toPath(path, i);
      if (item === null || typeof item !== "object") {
        wanted.push(item);
        if (node.has(item)) kept.add(item);
        return;
      }
      const origin = this.draft.origin.get(item);
      if (origin !== undefined && node.has(origin) && !kept.has(origin)) {
        kept.add(origin);
        this.keep(origin, item, at);
        wanted.push(origin);
        return;
      }
      const same = members.find((member) => !kept.has(member) && this.isSame(member, item, at));
      if (same !== undefined) {
        kept.add(same);
        wanted.push(same);
        return;
      }
      wanted.push(this.toValue(item, at));
    });
    members.forEach((member) => {
      if (!kept.has(member)) node.delete(member);
    });
    wanted.forEach((member) => {
      if (!node.has(member)) node.add(member);
    });
    if (this.ordered.has(path) && !wanted.every((member, i) => Array.from(node.values())[i] === member)) {
      node.clear();
      wanted.forEach((member) => node.add(member));
    }
  }
}

/**
 * A node MobX observes: what differs is written in it. Any other is replaced.
 */
function isWrittenInPlace(node: object): boolean {
  return isObservable(node) && (isObservableObject(node) || isObservableArray(node) || isObservableMap(node) || isObservableSet(node) || isBoxedObservable(node));
}

function fieldsOf(value: any): Array<[PropertyKey, unknown]> {
  const keys: PropertyKey[] = Object.keys(value);
  return keys
    .concat(Object.getOwnPropertySymbols(value).filter((key) => Object.prototype.propertyIsEnumerable.call(value, key)))
    .map((key): [PropertyKey, unknown] => [key, value[key]])
    .filter(([, item]) => item !== undefined);
}

function toPath(path: string, key: unknown): string {
  return `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
}
