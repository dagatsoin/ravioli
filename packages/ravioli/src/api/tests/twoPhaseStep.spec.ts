import { autorun, observable, observe, reaction } from "mobx";
import { createContainer } from "../..";
import { Write, asAccepted, persist, settle } from "./helpers";

/**
 * A step in two phases (decided by Daniel on 2026-12-09, a quick fix):
 * (1) the draft: the acceptors work on a plain copy of the model, which MobX
 *     does not see; they may write and take back as they like;
 * (2) the report: the draft is compared with the model; nothing differs, then
 *     nothing is written and no step is taken; otherwise only what differs is
 *     written in the model, in one action. The model stays the same object,
 *     and a node which did not change keeps its reference.
 */

class Pet {
  name = "Rex";
  toys: string[] = ["bone"];
  rename(name: string) {
    this.name = name;
  }
}

type Model = {
  n: number;
  a: { x: number };
  b: { x: number };
  list: Array<{ id: number }>;
  table: Map<string, { v: number }>;
  tags: Set<string>;
  when: Date;
  o: { a: number } | number[];
  pet: Pet;
  seen?: number;
  readonly double: number;
};

function toModel(): Model {
  return {
    n: 0,
    a: { x: 1 },
    b: { x: 2 },
    list: [{ id: 1 }, { id: 2 }, { id: 3 }],
    table: new Map([["k", { v: 1 }]]),
    tags: new Set(["x"]),
    when: new Date(0),
    o: { a: 1 },
    pet: new Pet(),
    get double() {
      return this.n * 2;
    },
  };
}

function createMachine(writes?: Write[], model: Partial<Model> = {}) {
  let factory = createContainer<Model>()
    .addAcceptor("live", { mutator: (data, write: (data: Model) => void) => write(data) })
    .addActions({ live: "live" });
  if (writes) {
    factory = factory.addStepReaction(persist(writes));
  }
  // Assigned, not spread: a spread would read the getter and copy its value.
  const container = factory.create(Object.assign(toModel(), model), { warnOnIgnoredChanges: false });
  return { container, model: container.representationRef.current as Model };
}

beforeEach(function () {
  jest.spyOn(console, "info").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(function () {
  jest.restoreAllMocks();
});

describe("observers of the model", () => {
  function watch(model: Model) {
    const seen = { observe: [] as number[], autorun: -1, autorunB: -1, reactionB: 0 };
    const stops = [
      observe(model, "n", ({ newValue }: any) => seen.observe.push(newValue)),
      autorun(() => {
        model.n;
        seen.autorun++;
      }),
      autorun(() => {
        model.b.x;
        seen.autorunB++;
      }),
      reaction(() => model.b, () => seen.reactionB++),
    ];
    return { seen, stop: () => stops.forEach((stop) => stop()) };
  }

  test.each([
    ["a value and its return", (data: Model) => { data.n = 5; data.n = 0; }],
    ["an object recreated", (data: Model) => { data.b = { x: 2 }; }],
    ["a push and a pop", (data: Model) => { data.list.push({ id: 4 }); data.list.pop(); }],
    ["a map put in another order", (data: Model) => { data.table.set("z", { v: 0 }); data.table.delete("z"); }],
  ])("%s: nothing changed, nothing seen", (_, write) => {
    const { container, model } = createMachine();
    const { seen, stop } = watch(model);
    container.actions.live(write);
    stop();
    expect(container.stepId).toBe(0);
    expect(seen).toEqual({ observe: [], autorun: 0, autorunB: 0, reactionB: 0 });
  });

  test("a real change: seen once, never what was in the middle", () => {
    const { container, model } = createMachine();
    const { seen, stop } = watch(model);
    container.actions.live((data) => {
      data.n = 5;
      data.n = 7;
      data.n = 1;
    });
    stop();
    expect(container.stepId).toBe(1);
    expect(seen).toEqual({ observe: [1], autorun: 1, autorunB: 0, reactionB: 0 });
  });

  test("a view on a sub-object which did not change does not run again, even recreated", () => {
    const { container, model } = createMachine();
    const b = model.b;
    const { seen, stop } = watch(model);
    container.actions.live((data) => {
      data.n = 1;
      data.b = { x: 2 };
    });
    stop();
    expect(container.stepId).toBe(1);
    expect(model.b).toBe(b);
    expect(seen.autorunB).toBe(0);
    expect(seen.reactionB).toBe(0);
  });

  test("the model stays the same object", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.n = 1;
    });
    expect(container.representationRef.current).toBe(model);
    expect(model.n).toBe(1);
  });
});

describe("what the report keeps", () => {
  test("an alias of the model: a write in one place is seen in the other, none lost", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.b = data.a;
    });
    expect(model.b).toBe(model.a);
    container.actions.live((data) => {
      data.a.x = 9;
    });
    expect(model.a.x).toBe(9);
    expect(model.b).toBe(model.a);
  });

  test("an alias made in the draft is an alias in the model", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.b = data.a;
      data.a.x = 5;
    });
    expect(model.b).toBe(model.a);
    expect(model.a.x).toBe(5);
  });

  test("a node replaced stays replaced; a node written in place stays the node", () => {
    const { container, model } = createMachine();
    const a = model.a;
    const b = model.b;
    container.actions.live((data) => {
      data.a.x = 3;
      data.b = { x: 3 };
    });
    expect(model.a).toBe(a);
    expect(model.b).not.toBe(b);
    expect(model.b.x).toBe(3);
  });

  test("a shift moves the nodes, it does not rewrite them", () => {
    const { container, model } = createMachine();
    const [, second, third] = model.list;
    container.actions.live((data) => {
      data.list.shift();
    });
    expect(model.list.map(({ id }) => id)).toEqual([2, 3]);
    expect(model.list[0]).toBe(second);
    expect(model.list[1]).toBe(third);
  });

  test("an unshift keeps the nodes it moves", () => {
    const { container, model } = createMachine();
    const first = model.list[0];
    container.actions.live((data) => {
      data.list.unshift({ id: 0 });
    });
    expect(model.list.map(({ id }) => id)).toEqual([0, 1, 2, 3]);
    expect(model.list[1]).toBe(first);
  });

  test("an array in place of an object", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.o = [1, 2];
    });
    expect(container.stepId).toBe(1);
    expect(Array.isArray(model.o)).toBe(true);
    expect(model.o).toEqual([1, 2]);
  });

  test("a map, a set and a date", () => {
    const { container, model } = createMachine();
    const value = model.table.get("k");
    container.actions.live((data) => {
      data.table.get("k")!.v = 2;
      data.table.set("l", { v: 3 });
      data.tags.add("y");
      data.when = new Date(5);
    });
    expect(container.stepId).toBe(1);
    expect(model.table.get("k")).toBe(value);
    expect(model.table.get("k")!.v).toBe(2);
    expect(model.table.get("l")!.v).toBe(3);
    expect(Array.from(model.tags)).toEqual(["x", "y"]);
    expect(model.when.getTime()).toBe(5);
  });

  /**
   * An instance of a class MobX does not observe can not be copied as it is
   * (a private field, what its constructor closed over): it is shared by the
   * draft and the model, compared by reference, and said once. What is
   * written in it is seen by nobody, as MobX did not see it in 1.8.
   */
  describe("an instance of a class MobX does not observe", () => {
    // A private field, as TypeScript writes #secret for older targets: held
    // for the instance only, and refused to any other object, a copy too.
    const secrets = new WeakMap<object, string>();
    class Vault {
      name = "vault";
      constructor() {
        secrets.set(this, "s3cr3t");
      }
      get secret(): string {
        if (!secrets.has(this)) throw new TypeError("Cannot read private member #secret");
        return secrets.get(this)!;
      }
      seal(word: string) {
        if (!secrets.has(this)) throw new TypeError("Cannot write private member #secret");
        secrets.set(this, word);
      }
    }
    function createVaultMachine() {
      const container = createContainer<{ vault: Vault; n: number }>()
        .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
        .addActions({ live: "live" })
        .create({ vault: new Vault(), n: 0 });
      return { container, model: container.representation as { vault: Vault; n: number } };
    }
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    test("is the very instance in the draft: its private fields work", () => {
      const { container, model } = createVaultMachine();
      const vault = model.vault;
      container.actions.live((data) => {
        expect(data.vault).toBe(vault);
        data.vault.seal("other");
        data.n = 1;
      });
      expect(container.stepId).toBe(1);
      expect(model.vault).toBe(vault);
      expect(model.vault.secret).toBe("other");
    });

    test("is never replaced by a copy, and is said once, with its path", () => {
      const { container, model } = createVaultMachine();
      const vault = model.vault;
      container.actions.live((data) => {
        data.vault.name = "renamed";
      });
      container.actions.live((data) => {
        data.n = 1;
      });
      expect(model.vault).toBe(vault);
      expect(model.vault.secret).toBe("s3cr3t");
      // Written in it: seen by nobody, so no step for that write alone.
      expect(container.stepId).toBe(1);
      const told = warn.mock.calls.map((call) => call[0]).filter((line) => /\/vault\b/.test(line));
      expect(told).toHaveLength(1);
      expect(container.lastProposal?.warnings).toContainEqual({ kind: "opaque", path: "/vault" });
    });
  });

  test("an instance unchanged is the one from before", () => {
    const { container, model } = createMachine();
    const pet = model.pet;
    container.actions.live((data) => {
      data.n = 1;
    });
    expect(model.pet).toBe(pet);
  });

  test("a getter of the model, read by the acceptor, reads the draft", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.n = 2;
      data.seen = data.double;
    });
    expect(model.seen).toBe(4);
    expect(model.double).toBe(4);
  });

  test("lastProposal says it: stepped for a step, unchanged otherwise", () => {
    const { container } = createMachine();
    container.actions.live((data) => {
      data.n = 0;
    });
    expect(container.lastProposal?.outcome).toBe("unchanged");
    container.actions.live((data) => {
      data.n = 1;
    });
    expect(container.lastProposal?.outcome).toBe("stepped");
  });
});

/**
 * A node of the model given in the payload is the same node for the
 * acceptors, as in 1.8: the draft holds a copy of it, and the payload is
 * given that copy. A condition answers the same before or after a mutator.
 */
describe("a node of the model in the payload", () => {
  type Bag = {
    n: number;
    list: Array<{ id: number }>;
    table: Map<string, { id: number }>;
    tags: Set<{ id: number }>;
  };
  function createBag() {
    return createContainer<Bag>()
      .addAcceptor("inc", { mutator: (data) => { data.n = data.n + 1; } })
      .addAcceptor("remove", {
        condition: (data, item: { id: number }) => data.list.includes(item),
        mutator: (data, item: { id: number }) => {
          (data.list as any).remove(item);
        },
      })
      .addAcceptor("cut", {
        condition: (data, item: { id: number }) => data.list.indexOf(item) >= 0,
        mutator: (data, item: { id: number }) => {
          data.list.splice(data.list.indexOf(item), 1);
        },
      })
      .addAcceptor("forget", {
        condition: (data, { item }: { item: { id: number } }) =>
          Array.from(data.table.values()).some((value) => value === item),
        mutator: (data, { item }: { item: { id: number } }) => {
          const key = Array.from(data.table.entries()).find(([, value]) => value === item)![0];
          data.table.delete(key);
        },
      })
      .addAcceptor("untag", {
        condition: (data, member: { id: number }) => data.tags.has(member),
        mutator: (data, member: { id: number }) => {
          data.tags.delete(member);
        },
      })
      .addActions({
        inc: "inc",
        remove: "remove",
        cut: "cut",
        forget: "forget",
        untag: "untag",
      })
      .create({
        n: 0,
        list: [{ id: 1 }, { id: 2 }],
        table: new Map([["a", { id: 3 }], ["b", { id: 4 }]]),
        tags: new Set([{ id: 5 }, { id: 6 }]),
      });
  }

  test("remove and includes on an item of a list", () => {
    const container = createBag();
    const model = container.representation;
    const second = model.list[1];
    container.actions.remove(model.list[0]);
    expect(container.stepId).toBe(1);
    expect(model.list.map(({ id }) => id)).toEqual([2]);
    expect(model.list[0]).toBe(second);
  });

  test("indexOf on an item of a list", () => {
    const container = createBag();
    const model = container.representation;
    // The first: indexOf at -1 would splice the last one out.
    container.actions.cut(model.list[0]);
    expect(model.list.map(({ id }) => id)).toEqual([2]);
  });

  test("=== on a value of a map", () => {
    const container = createBag();
    const model = container.representation;
    container.actions.forget({ item: model.table.get("a")! });
    expect(container.stepId).toBe(1);
    expect(Array.from(model.table.keys())).toEqual(["b"]);
  });

  test("has and delete on a member of a set", () => {
    const container = createBag();
    const model = container.representation;
    const [first, second] = Array.from(model.tags);
    container.actions.untag(first);
    expect(container.stepId).toBe(1);
    expect(Array.from(model.tags)).toEqual([second]);
  });

  test("a condition answers the same, alone or after a mutator", () => {
    const container = createBag();
    const model = container.representation;
    container.compose(({ inc, remove }: any) => [inc(), remove(model.list[0])]);
    expect(container.stepId).toBe(1);
    expect(asAccepted(container.lastAttempt).rejected).toEqual([]);
    expect(model.n).toBe(1);
    expect(model.list.map(({ id }) => id)).toEqual([2]);
  });

  test("the payload is left as it was given", () => {
    const container = createBag();
    const model = container.representation;
    const item = model.table.get("a")!;
    const payload = { item };
    container.compose(({ inc, forget }: any) => [inc(), forget(payload)]);
    expect(payload.item).toBe(item);
    expect(Array.from(model.table.keys())).toEqual(["b"]);
  });
});

describe("forms of the model the draft keeps", () => {
  test("a sparse array keeps its length and its holes", () => {
    const container = createContainer<{ l: number[]; o?: { l: number[] } }>()
      .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
      .addActions({ live: "live" })
      .create({ l: [] });
    container.actions.live((data) => {
      // eslint-disable-next-line no-sparse-arrays
      data.l = [1, , , 4];
      // eslint-disable-next-line no-sparse-arrays
      data.o = { l: [1, , 3] };
    });
    const model = container.representation;
    expect(container.stepId).toBe(1);
    expect(model.l.length).toBe(4);
    expect(model.l[1]).toBeUndefined();
    expect(model.l[3]).toBe(4);
    expect(model.o!.l.length).toBe(3);
    expect(model.o!.l[2]).toBe(3);
  });

  test("a setter of an observable object works in a mutator, as in 1.7", () => {
    const container = createContainer<{ o: { _v: number; v: number } }>()
      .addAcceptor("set", {
        mutator: (data, v: number) => {
          data.o.v = v;
        },
      })
      .addActions({ set: "set" })
      .create({
        o: {
          _v: 1,
          get v() {
            return this._v;
          },
          set v(x: number) {
            this._v = x;
          },
        },
      });
    container.actions.set(7);
    expect(container.stepId).toBe(1);
    expect(container.representation.o.v).toBe(7);
    expect(container.representation.o._v).toBe(7);
  });
});

describe("the step around the report", () => {
  test("an awaited reaction which fails takes the report back", async () => {
    const writes: Write[] = [];
    const { container, model } = createMachine(writes, { when: undefined as any, pet: undefined as any });
    const a = model.a;
    container.actions.live((data) => {
      data.n = 1;
      data.a.x = 2;
      data.b = { x: 9 };
    });
    expect(model.n).toBe(1);
    writes[0].fail(new Error("the database is down"));
    await settle();
    expect(container.stepId).toBe(0);
    expect(asAccepted(container.lastAttempt).undone).toBe(true);
    expect(model.n).toBe(0);
    expect(model.a).toBe(a);
    expect(model.a.x).toBe(1);
    expect(model.b.x).toBe(2);
  });

  test("a NAP chain: each step reported in turn", () => {
    const container = createContainer<{ n: number }>()
      .addAcceptor("set", { mutator: (data, n: number) => { data.n = n; } })
      .addActions({ set: "set" })
      .addStepReaction({
        runOnInit: false,
        when: ({ data }) => data.n < 3,
        do: ({ actions, data }) => actions.set(data.n + 1),
      })
      .create({ n: 0 });
    const model = container.representationRef.current;
    const seen: number[] = [];
    const stop = observe(model, "n", ({ newValue }: any) => seen.push(newValue));
    container.actions.set(1);
    stop();
    expect(container.stepId).toBe(3);
    expect(seen).toEqual([1, 2, 3]);
  });

  test("restore and reset write in the model as before", () => {
    const { container, model } = createMachine();
    container.actions.live((data) => {
      data.n = 1;
    });
    container.reset({ ...toModel() });
    expect(model.n).toBe(0);
    expect(container.representationRef.current).toBe(model);
  });

  test("proposals which wait are reported each in its step", async () => {
    const writes: Write[] = [];
    const { container, model } = createMachine(writes, { when: undefined as any, pet: undefined as any });
    container.actions.live((data) => {
      data.n = 1;
    });
    // The container is closed until the save is done: these wait.
    container.actions.live((data) => {
      data.n = data.n + 1;
    });
    container.actions.live((data) => {
      data.n = data.n + 1;
    });
    expect(model.n).toBe(1);
    writes[0].done();
    await settle();
    writes[1].done();
    await settle();
    writes[2].done();
    await settle();
    expect(model.n).toBe(3);
    expect(container.stepId).toBe(3);
  });
});

// The observable() of MobX, should a test need one.
export const unused = observable;
