import { autorun, observe, reaction, toJS } from "mobx";
import { createContainer } from "../..";
import { Write, asAccepted, asRejected, persist, settle } from "./helpers";

/**
 * A proposal the model accepts but which changes nothing is not a step: the
 * step id does not tick, no step reaction runs, the control states are not
 * computed again and nothing is published. "Nothing changed" is the deep,
 * structural difference between the model before and after the acceptors:
 * arrays and objects compared item by item, at every level. A new reference
 * to the same content is not a change.
 */

type Model = {
  n: number;
  seen: number;
  o: { a: number };
  list: number[];
  deep: { one: { two: { three: number } } };
  table: Map<string, { v: number }>;
};

const SECRET = Symbol("secret");

function toModel(): Model {
  return {
    n: 0,
    seen: 0,
    o: { a: 1 },
    list: [1, 2],
    deep: { one: { two: { three: 3 } } },
    table: new Map([["k", { v: 1 }]]),
  };
}

function createMachine({ withReactions = true, withRepresentation = false } = {}) {
  const log: Array<{ stepId: number; accepted: string[]; patches: number }> = [];
  const nap: string[] = [];
  const predicateCalls = { count: 0 };
  let factory = createContainer<Model>()
    .addAcceptor("refresh", { mutator: (data) => { data.n = data.n; } })
    .addAcceptor("recreateObject", { mutator: (data) => { data.o = { a: data.o.a }; } })
    .addAcceptor("recreateList", { mutator: (data) => { data.list = [...data.list]; } })
    .addAcceptor("pushPop", { mutator: (data) => { data.list.push(3); data.list.pop(); } })
    .addAcceptor("thereAndBack", { mutator: (data) => { data.n = 1; data.n = 0; } })
    .addAcceptor("recreateDeep", { mutator: (data) => { data.deep.one = { two: { three: data.deep.one.two.three } }; } })
    .addAcceptor("recreateMapValue", { mutator: (data) => { data.table.set("k", { v: data.table.get("k")!.v }); } })
    .addAcceptor("changeDeep", { mutator: (data, three: number) => { data.deep.one.two.three = three; } })
    .addAcceptor("advance", { condition: (data) => data.n === 1, mutator: (data) => { data.n = 2; } })
    .addAcceptor("mark", { mutator: (data) => { data.seen = data.seen + 1; } })
    .addControlStatePredicate("OPEN", ({ data }) => {
      predicateCalls.count++;
      return data.n === 0;
    })
    .addControlStatePredicate("JUST_REFRESHED", ({ acceptedMutations }) =>
      acceptedMutations.some((m) => m.type === "refresh")
    )
    .addActions({
      refresh: "refresh",
      recreateObject: "recreateObject",
      recreateList: "recreateList",
      pushPop: "pushPop",
      thereAndBack: "thereAndBack",
      recreateDeep: "recreateDeep",
      recreateMapValue: "recreateMapValue",
      changeDeep: "changeDeep",
      advance: "advance",
      mark: "mark",
      slow: {
        isAsync: true,
        isCancelable: true,
        action: () =>
          new Promise<Array<{ type: "mark"; payload: undefined }>>((resolve) =>
            setTimeout(() => resolve([{ type: "mark", payload: undefined }]), 5)
          ),
      },
    });
  if (withReactions) {
    factory = factory
      .addStepReaction({
        runOnInit: false,
        do: ({ delta }) => {
          log.push({
            stepId: container.stepId,
            accepted: delta.acceptedMutations.map((m) => m.type),
            patches: delta.patches.length,
          });
        },
      })
      .addStepReaction({
        runOnInit: false,
        // A NAP: after a refresh, it marks the model.
        when: ({ delta }) => delta.acceptedMutations.some((m) => m.type === "refresh"),
        do: ({ actions }) => {
          nap.push("mark");
          actions.mark();
        },
      });
  }
  if (withRepresentation) {
    factory = factory.setRepresentation(({ data, controlStates }) => ({
      view: `n=${data.n}`,
      states: controlStates.join(","),
    })) as any;
  }
  const container = factory.create(toModel());
  return { container, log, nap, predicateCalls };
}

/**
 * What the observers of the container see while the work is done.
 */
function watchObservers(container: { representation: any; controlStates: any; lastAttempt: any }, work: () => void) {
  const seen = { representation: 0, identity: 0, controlStates: 0, lastAttempt: 0 };
  const stops = [
    reaction(() => JSON.stringify(toJS(container.representation)), () => seen.representation++),
    // Whoever holds a node of the model sees it is the same node.
    reaction(() => [container.representation.o, container.representation.list, container.representation.deep?.one], () => seen.identity++, {
      equals: (a: any[], b: any[]) => a.every((x, i) => x === b[i]),
    }),
    reaction(() => container.controlStates.slice(), () => seen.controlStates++),
    reaction(() => container.lastAttempt, () => seen.lastAttempt++),
  ];
  try {
    work();
  } finally {
    stops.forEach((stop) => stop());
  }
  return seen;
}

describe("a proposal which changes nothing is not a step", () => {
  const unchanging = [
    "refresh",
    "recreateObject",
    "recreateList",
    "pushPop",
    "thereAndBack",
    "recreateDeep",
    "recreateMapValue",
  ] as const;

  describe.each([
    ["with step reactions", true],
    ["without any step reaction", false],
  ])("%s", (_, withReactions) => {
    test.each(unchanging)("%s: no step id, no reaction, no NAP, nothing published", (name) => {
      const { container, log, nap } = createMachine({ withReactions });
      const before = JSON.stringify(toJS(container.representation));
      const seen = watchObservers(container, () => (container.actions as any)[name]());
      expect(container.stepId).toBe(0);
      expect(log).toEqual([]);
      expect(nap).toEqual([]);
      expect(JSON.stringify(toJS(container.representation))).toBe(before);
      expect(seen.representation).toBe(0);
      expect(seen.identity).toBe(0);
      expect(seen.controlStates).toBe(0);
      // Reported, as a refusal is.
      expect(seen.lastAttempt).toBe(1);
      const attempt = asAccepted(container.lastAttempt);
      expect(attempt.stepId).toBe(0);
      expect(attempt.accepted.map((m) => m.type)).toEqual([name]);
      expect(attempt.settled).toBe(true);
    });
  });

  test("the control states are not computed again", () => {
    const { container, predicateCalls } = createMachine();
    const calls = predicateCalls.count;
    container.actions.refresh();
    expect(predicateCalls.count).toBe(calls);
    // A predicate which reads the accepted mutations is not told of it.
    expect(container.controlStates.slice()).toEqual(["OPEN"]);
  });

  test("a custom representation is not derived again", () => {
    const { container } = createMachine({ withRepresentation: true });
    const representation = container.representation;
    const seen = { count: 0 };
    const stop = reaction(() => JSON.stringify(toJS(container.representation)), () => seen.count++);
    container.actions.refresh();
    stop();
    expect(container.representation).toBe(representation);
    expect(seen.count).toBe(0);
    expect(container.stepId).toBe(0);
  });

  test("an object recreated with the same content keeps its node", () => {
    const { container } = createMachine();
    const node = (container.representation as any).o;
    const deepNode = (container.representation as any).deep.one;
    const listNode = (container.representation as any).list;
    container.actions.recreateObject();
    container.actions.recreateDeep();
    container.actions.recreateList();
    expect((container.representation as any).o).toBe(node);
    expect((container.representation as any).deep.one).toBe(deepNode);
    expect((container.representation as any).list).toBe(listNode);
    expect(container.stepId).toBe(0);
  });

  test("whoever observes a key sees no net change", () => {
    const { container } = createMachine();
    const writes = { count: 0 };
    const stop = observe(container.representation as any, "n", () => writes.count++);
    container.actions.refresh();
    stop();
    expect(writes.count).toBe(0);
  });

  /**
   * What MobX itself tells of a proposal which changes nothing: nothing. The
   * acceptors work on a draft MobX does not see (decided by Daniel on
   * 2026-12-09, a quick fix).
   */
  describe("what MobX tells of the writes of a proposal without effect", () => {
    test("the node is the one from before; a reaction, an autorun, observe on the model see nothing", () => {
      const { container } = createMachine();
      const model = container.representation as any;
      const node = model.o;
      const seen = { reaction: 0, autorun: -1, observe: 0 };
      const stops = [
        reaction(() => model.o, () => seen.reaction++),
        autorun(() => {
          model.o;
          seen.autorun++;
        }),
        observe(model, "o", () => seen.observe++),
      ];
      container.actions.recreateObject();
      stops.forEach((stop) => stop());
      expect(container.stepId).toBe(0);
      expect(model.o).toBe(node);
      expect(seen.reaction).toBe(0);
      expect(seen.autorun).toBe(0);
      expect(seen.observe).toBe(0);
    });

    test("a value written then written back: nothing seen", () => {
      const { container } = createMachine();
      const model = container.representation as any;
      const seen = { reaction: 0, autorun: -1, observe: 0 };
      const stops = [
        reaction(() => model.n, () => seen.reaction++),
        autorun(() => {
          model.n;
          seen.autorun++;
        }),
        observe(model, "n", () => seen.observe++),
      ];
      container.actions.thereAndBack();
      stops.forEach((stop) => stop());
      expect(container.stepId).toBe(0);
      expect(seen.reaction).toBe(0);
      expect(seen.autorun).toBe(0);
      expect(seen.observe).toBe(0);
    });
  });

  test("a real change three levels deep is a step", () => {
    const { container, log } = createMachine();
    container.actions.changeDeep(4);
    expect(container.stepId).toBe(1);
    expect(log).toEqual([{ stepId: 1, accepted: ["changeDeep"], patches: 1 }]);
    expect((container.representation as any).deep.one.two.three).toBe(4);
    expect(asAccepted(container.lastAttempt).stepId).toBe(0);
  });

  test("a deep write of the same value is not a step", () => {
    const { container, log } = createMachine();
    container.actions.changeDeep(3);
    expect(container.stepId).toBe(0);
    expect(log).toEqual([]);
  });

  test("a proposal refused whole is still nothing", () => {
    const { container, log, nap } = createMachine();
    const seen = watchObservers(container, () => container.actions.advance());
    expect(container.stepId).toBe(0);
    expect(log).toEqual([]);
    expect(nap).toEqual([]);
    expect(seen.controlStates).toBe(0);
    expect(seen.representation).toBe(0);
    expect(asRejected(container.lastAttempt).stepId).toBe(0);
  });

  test("a proposal partly refused which changes nothing is not a step", () => {
    const { container, log } = createMachine();
    container.compose((actions: any) => [actions.refresh(), actions.advance()]);
    expect(container.stepId).toBe(0);
    expect(log).toEqual([]);
    const attempt = asAccepted(container.lastAttempt);
    expect(attempt.accepted.map((m) => m.type)).toEqual(["refresh"]);
    expect(attempt.rejected.map((r) => r.mutation.type)).toEqual(["advance"]);
  });

  test("a cancelable action waiting is not made stale by a proposal which changes nothing", async () => {
    const { container } = createMachine({ withReactions: false });
    const pending = container.actions.slow();
    container.actions.refresh();
    await pending;
    await settle();
    expect(container.stepId).toBe(1);
    expect((container.representation as any).seen).toBe(1);
    expect(asAccepted(container.lastAttempt).accepted.map((m) => m.type)).toEqual(["mark"]);
  });

  test("attempt tells at once that the proposal was accepted, without a step", async () => {
    const writes: Write[] = [];
    const container = createContainer<{ n: number }>()
      .addAcceptor("refresh", { mutator: (data) => { data.n = data.n; } })
      .addActions({ refresh: "refresh" })
      .addStepReaction(persist(writes))
      .create({ n: 0 });
    const attempt = await container.attempt.refresh();
    expect(attempt).toEqual({
      status: "accepted",
      stepId: 0,
      attemptedAt: 0,
      accepted: [{ type: "refresh", payload: undefined }],
      rejected: [],
      settled: true,
    });
    // The attempt is the one of 1.8.0: what became of the proposal is on
    // lastProposal (decided by Daniel on 2026-12-09).
    expect(container.lastProposal?.outcome).toBe("unchanged");
    // No step, so nothing for the awaited reaction to write.
    expect(writes).toHaveLength(0);
    expect(container.stepId).toBe(0);
  });

  describe("what a reader finds, in the order it finds it", () => {
    type Shelf = {
      o: Record<string, number>;
      table: Map<string, number>;
      tags: Set<unknown>;
      when: Date;
    };
    function createShelf() {
      const container = createContainer<Shelf>()
        .addAcceptor("live", { mutator: (data, write: (data: Shelf) => void) => write(data) })
        .addActions({ live: "live" })
        .addStepReaction({ runOnInit: false, do: () => undefined })
        .create({
          o: { a: 1, b: 2 },
          table: new Map([["x", 1], ["y", 2]]),
          tags: new Set<unknown>(["red", { id: 1 }]),
          when: new Date(0),
        });
      return { container, model: container.representation as unknown as Shelf };
    }

    test("a member of a set recreated with the same content is not a change, and is kept", () => {
      const { container, model } = createShelf();
      const member = Array.from(model.tags)[1];
      container.actions.live((data) => {
        data.tags.clear();
        data.tags.add("red");
        data.tags.add({ id: 1 });
      });
      expect(container.stepId).toBe(0);
      expect(Array.from(model.tags)[1]).toBe(member);
    });

    test("a member of a set changed deep is a change", () => {
      const { container } = createShelf();
      container.actions.live((data) => {
        data.tags.clear();
        data.tags.add("red");
        data.tags.add({ id: 2 });
      });
      expect(container.stepId).toBe(1);
    });

    test("a date recreated at the same time is not a change, another time is", () => {
      const { container, model } = createShelf();
      const when = model.when;
      container.actions.live((data) => {
        data.when = new Date(0);
      });
      expect(container.stepId).toBe(0);
      expect(model.when).toBe(when);
      container.actions.live((data) => {
        data.when = new Date(1);
      });
      expect(container.stepId).toBe(1);
    });

    test("a field named by a symbol is part of the model", () => {
      const { container } = createShelf();
      container.actions.live((data) => {
        (data.o as any)[SECRET] = 1;
      });
      expect(container.stepId).toBe(1);
    });

    test("a copy inside a node the copy of its holder shares is put back too", () => {
      const container = createContainer<{ pets: Array<{ toys: string[] }> }>()
        .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
        .addActions({ live: "live" })
        .create({ pets: [{ toys: ["bone"] }] });
      const model = container.representation as any;
      const pets = model.pets;
      const toys = model.pets[0].toys;
      container.actions.live((data) => {
        data.pets = data.pets.slice();
        data.pets[0].toys = data.pets[0].toys.slice();
      });
      expect(container.stepId).toBe(0);
      expect(model.pets).toBe(pets);
      expect(model.pets[0].toys).toBe(toys);
    });

    test("a node written once taken out is not put back: its copy holds what it held", () => {
      const { container, model } = createShelf();
      container.actions.live((data) => {
        const old = data.o;
        data.o = { a: 1, b: 2 };
        old.a = 9;
      });
      expect(container.stepId).toBe(0);
      expect(model.o).toEqual({ a: 1, b: 2 });
    });

    test("a key added then deleted is not a change", () => {
      const { container } = createShelf();
      container.actions.live((data) => {
        data.o.c = 3;
        delete data.o.c;
        data.table.set("z", 3);
        data.table.delete("z");
      });
      expect(container.stepId).toBe(0);
    });
  });

  describe("three outcomes: refused, accepted with a change, accepted without effect", () => {
    function createCounter() {
      return createContainer<{ n: number }>()
        .addAcceptor("set", {
          condition: (_, n: number) => n >= 0,
          mutator: (data, n: number) => { data.n = n; },
        })
        .addActions({ set: "set", nothing: () => [] })
        .addStepReaction({ runOnInit: false, do: () => undefined })
        .create({ n: 0 });
    }

    test("accepted with a change: a step, the attempt as in 1.8.0, lastProposal stepped", async () => {
      const container = createCounter();
      const attempt = await container.attempt.set(1);
      expect(container.stepId).toBe(1);
      expect(asAccepted(attempt)).not.toHaveProperty("changed");
      expect(container.lastProposal?.outcome).toBe("stepped");
    });

    test("accepted without effect: no step, the attempt as in 1.8.0, lastProposal unchanged", async () => {
      const container = createCounter();
      const attempt = await container.attempt.set(0);
      expect(container.stepId).toBe(0);
      expect(asAccepted(attempt)).not.toHaveProperty("changed");
      expect(asAccepted(container.lastAttempt)).not.toHaveProperty("changed");
      expect(container.lastProposal?.outcome).toBe("unchanged");
    });

    test("refused: no step, lastProposal rejected", async () => {
      const container = createCounter();
      const attempt = await container.attempt.set(-1);
      expect(container.stepId).toBe(0);
      expect(asRejected(attempt)).not.toHaveProperty("changed");
      expect(container.lastProposal?.outcome).toBe("rejected");
    });

    test("whoever reads the status alone still finds accepted when the guard passed", async () => {
      const container = createCounter();
      const unchanged = await container.attempt.set(0);
      const changed = await container.attempt.set(1);
      expect([unchanged.status, changed.status]).toEqual(["accepted", "accepted"]);
    });

    test("a proposal of no mutation runs no guard: it is refused, with nothing to refuse", async () => {
      const container = createCounter();
      const attempt = await container.attempt.nothing();
      expect(container.stepId).toBe(0);
      expect(asRejected(attempt).rejected).toEqual([]);
    });
  });

  /**
   * Absent and empty, as TypeScript reads them (decided by Daniel on
   * 2026-12-09): a field which holds undefined is a field which is not there.
   * null is a value of its own.
   */
  describe("a field which holds undefined is a field which is absent", () => {
    type Loose = {
      o: Record<string, unknown>;
      deep: { one: { two: Record<string, unknown> } };
      list: Array<Record<string, unknown>>;
      items: unknown[];
    };
    function createLoose(start: Partial<Loose> = {}) {
      return createContainer<Loose>()
        .addAcceptor("live", { mutator: (data, write: (data: Loose) => void) => write(data) })
        .addActions({ live: "live" })
        .addStepReaction({ runOnInit: false, do: () => undefined })
        .create({
          o: { a: 1 },
          deep: { one: { two: { a: 1 } } },
          list: [{ a: 1 }],
          items: [],
          ...start,
        });
    }

    test.each([
      ["on the model's object", (data: Loose) => { data.o.z = undefined; }],
      ["three levels deep", (data: Loose) => { data.deep.one.two.z = undefined; }],
      ["in an object held by an array", (data: Loose) => { data.list[0].z = undefined; }],
      ["in an object recreated", (data: Loose) => { data.o = { a: 1, z: undefined }; }],
    ])("a key added with undefined, %s: no step", (_, write) => {
      const container = createLoose();
      container.actions.live(write);
      expect(container.stepId).toBe(0);
      expect(container.lastProposal?.outcome).toBe("unchanged");
    });

    test.each([
      ["on the model's object", (data: Loose) => { delete data.o.z; }],
      ["three levels deep", (data: Loose) => { delete data.deep.one.two.z; }],
      ["in an object held by an array", (data: Loose) => { delete data.list[0].z; }],
      ["in an object recreated", (data: Loose) => { data.o = { a: 1 }; }],
    ])("a key which held undefined taken out, %s: no step", (_, write) => {
      const container = createLoose({
        o: { a: 1, z: undefined },
        deep: { one: { two: { a: 1, z: undefined } } },
        list: [{ a: 1, z: undefined }],
      });
      container.actions.live(write);
      expect(container.stepId).toBe(0);
    });

    test("a key added with undefined among keys which keep their order: no step", () => {
      const container = createLoose({ o: { a: 1, b: 2 } });
      container.actions.live((data) => {
        data.o = { a: 1, z: undefined, b: 2 };
      });
      expect(container.stepId).toBe(0);
    });

    test("a key added with null: a step", () => {
      const container = createLoose();
      container.actions.live((data) => {
        data.o.z = null;
      });
      expect(container.stepId).toBe(1);
    });

    test("undefined, then null: a step", () => {
      const container = createLoose({ o: { a: 1, z: undefined } });
      container.actions.live((data) => {
        data.o.z = null;
      });
      expect(container.stepId).toBe(1);
    });

    test("null, then undefined or taken out: a step", () => {
      const container = createLoose({ o: { a: 1, z: null } });
      container.actions.live((data) => {
        data.o.z = undefined;
      });
      expect(container.stepId).toBe(1);
      const other = createLoose({ o: { a: 1, z: null } });
      other.actions.live((data) => {
        delete data.o.z;
      });
      expect(other.stepId).toBe(1);
    });

    test("an array is not a set of fields: [undefined] in place of [] is a step", () => {
      const container = createLoose();
      container.actions.live((data) => {
        data.items.push(undefined);
      });
      expect(container.stepId).toBe(1);
    });
  });

  /**
   * The keys of an object put in another order, and nothing else (decided by
   * Daniel on 2026-12-09): nothing changed, as for TLA+ and Z3. The object
   * keeps the order it had, and Ravioli says the reorder was ignored.
   */
  describe("the keys of an object put in another order", () => {
    type Ordered = {
      o: Record<string, number>;
      deep: { one: { two: Record<string, number> } };
      list: Array<Record<string, number>>;
      table: Map<string, number>;
      tags: Set<string>;
    };
    function toOrdered(): Ordered {
      return {
        o: { a: 1, b: 2 },
        deep: { one: { two: { a: 1, b: 2 } } },
        list: [{ a: 1, b: 2 }],
        table: new Map([["x", 1], ["y", 2]]),
        tags: new Set(["x", "y"]),
      };
    }
    function createOrdered(options?: { warnOnIgnoredChanges?: boolean }) {
      const container = createContainer<Ordered>()
        .addAcceptor("live", { mutator: (data, write: (data: Ordered) => void) => write(data) })
        .addActions({ live: "live" })
        .addStepReaction({ runOnInit: false, do: () => undefined })
        .create(toOrdered(), options);
      return { container, model: container.representation as unknown as Ordered };
    }
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    test("alone: no step, the order from before is read again, and a warning names the object", () => {
      const { container, model } = createOrdered();
      const node = model.o;
      container.actions.live((data) => {
        delete data.o.a;
        data.o.a = 1;
      });
      expect(container.stepId).toBe(0);
      expect(container.lastProposal?.outcome).toBe("unchanged");
      expect(Object.keys(model.o)).toEqual(["a", "b"]);
      expect(model.o).toBe(node);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^\[RAVIOLI\] .*\/o\b.*ignored/);
    });

    test("an object recreated with its keys in another order: no step, its node and its order kept", () => {
      const { container, model } = createOrdered();
      const node = model.o;
      container.actions.live((data) => {
        data.o = { b: 2, a: 1 };
      });
      expect(container.stepId).toBe(0);
      expect(model.o).toBe(node);
      expect(Object.keys(model.o)).toEqual(["a", "b"]);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    test("nested, and in an object held by an array: no step, each order kept, each path told", () => {
      const { container, model } = createOrdered();
      container.actions.live((data) => {
        data.deep.one.two = { b: 2, a: 1 };
        delete data.list[0].a;
        data.list[0].a = 1;
      });
      expect(container.stepId).toBe(0);
      expect(Object.keys(model.deep.one.two)).toEqual(["a", "b"]);
      expect(Object.keys(model.list[0])).toEqual(["a", "b"]);
      const told = warn.mock.calls.map((call) => call[0]).join("\n");
      expect(told).toMatch(/\/deep\/one\/two\b/);
      expect(told).toMatch(/\/list\/0\b/);
    });

    test("with the warning turned off: nothing is said", () => {
      const { container, model } = createOrdered({ warnOnIgnoredChanges: false });
      container.actions.live((data) => {
        data.o = { b: 2, a: 1 };
      });
      expect(container.stepId).toBe(0);
      expect(Object.keys(model.o)).toEqual(["a", "b"]);
      expect(warn).not.toHaveBeenCalled();
    });

    // Only what differs is reported (decided by Daniel on 2026-12-09, a quick
    // fix): another order is no difference, so it is not written.
    test("with a real change: a step, the order from before is kept, and the reorder is said", () => {
      const { container, model } = createOrdered();
      const node = model.o;
      container.actions.live((data) => {
        data.o = { b: 2, a: 1 };
        data.deep.one.two.a = 9;
      });
      expect(container.stepId).toBe(1);
      expect(model.deep.one.two.a).toBe(9);
      expect(model.o).toBe(node);
      expect(Object.keys(model.o)).toEqual(["a", "b"]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/\/o\b.*ignored/);
    });

    test("a map put in another order: no step, its order from before read again, a warning with its path", () => {
      const { container, model } = createOrdered();
      const node = model.table;
      container.actions.live((data) => {
        data.table.delete("x");
        data.table.set("x", 1);
      });
      expect(container.stepId).toBe(0);
      expect(model.table).toBe(node);
      expect(Array.from(model.table.keys())).toEqual(["x", "y"]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^\[RAVIOLI\] .*\/table\b.*ignored/);
    });

    test("a set put in another order: no step, its order from before read again, a warning with its path", () => {
      const { container, model } = createOrdered();
      container.actions.live((data) => {
        data.tags.delete("x");
        data.tags.add("x");
      });
      expect(container.stepId).toBe(0);
      expect(Array.from(model.tags)).toEqual(["x", "y"]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^\[RAVIOLI\] .*\/tags\b.*ignored/);
    });

    test("a map and a set recreated in another order: no step, their nodes and order kept", () => {
      const { container, model } = createOrdered();
      const table = model.table;
      const tags = model.tags;
      container.actions.live((data) => {
        data.table = new Map([["y", 2], ["x", 1]]);
        data.tags = new Set(["y", "x"]);
      });
      expect(container.stepId).toBe(0);
      expect(model.table).toBe(table);
      expect(model.tags).toBe(tags);
      expect(Array.from(model.table.keys())).toEqual(["x", "y"]);
      expect(Array.from(model.tags)).toEqual(["x", "y"]);
      expect(warn).toHaveBeenCalledTimes(2);
    });

    test("a set of objects put in another order, each recreated: no step, nodes and order kept", () => {
      const container = createContainer<{ party: Set<{ id: number }> }>()
        .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
        .addActions({ live: "live" })
        .create({ party: new Set([{ id: 1 }, { id: 2 }]) });
      const model = container.representation as any;
      const members = Array.from(model.party);
      container.actions.live((data) => {
        data.party = new Set([{ id: 2 }, { id: 1 }]);
      });
      expect(container.stepId).toBe(0);
      expect(Array.from(model.party)).toEqual(members);
      expect(Array.from(model.party)[0]).toBe(members[0]);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    test("a map or a set whose content changed, in another order: a step", () => {
      const { container } = createOrdered();
      container.actions.live((data) => {
        data.table.delete("x");
        data.table.set("x", 3);
      });
      expect(container.stepId).toBe(1);
      container.actions.live((data) => {
        data.tags.delete("x");
        data.tags.add("z");
      });
      expect(container.stepId).toBe(2);
      // The value of x changed and is written; its new place in the map is
      // not (only what differs is reported), and that is said.
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/\/table\b/);
    });

    test("an array put in another order: a step", () => {
      const { container } = createOrdered();
      container.actions.live((data) => {
        data.list.push({ c: 3 });
        data.list.reverse();
      });
      expect(container.stepId).toBe(1);
    });
  });

  /**
   * A zero whose sign changed, and nothing else (decided by Daniel on
   * 2026-12-09, provisionally): nothing changed, as 0 === -0. The model keeps
   * the zero it had, so 1 / x reads the same, and Ravioli says the change
   * was ignored. NaN is NaN.
   */
  describe("the sign of a zero", () => {
    type Zeros = { n: number; m: number; list: number[]; table: Map<string, number> };
    function createZeros(start: Partial<Zeros> = {}, options?: { warnOnIgnoredChanges?: boolean }) {
      const container = createContainer<Zeros>()
        .addAcceptor("live", { mutator: (data, write: (data: Zeros) => void) => write(data) })
        .addActions({ live: "live" })
        .addStepReaction({ runOnInit: false, do: () => undefined })
        .create({ n: 0, m: 1, list: [0], table: new Map([["k", 0]]), ...start }, options);
      return { container, model: container.representation as unknown as Zeros };
    }
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    test.each([
      ["a field, 0 to -0", 0, (data: Zeros) => { data.n = -0; }, (model: Zeros) => model.n, /\/n\b/],
      ["a field, -0 to 0", -0, (data: Zeros) => { data.n = 0; }, (model: Zeros) => model.n, /\/n\b/],
      ["an array recreated", 0, (data: Zeros) => { data.list = [-0]; }, (model: Zeros) => model.list[0], /\/list\/0\b/],
      ["a value of a map", 0, (data: Zeros) => { data.table.set("k", -0); }, (model: Zeros) => model.table.get("k")!, /\/table\/k\b/],
    ])("%s: no step, the zero from before kept, a warning with its path", (_, start, write, read, path) => {
      const { container, model } = createZeros({
        n: start,
        list: [start],
        table: new Map([["k", start]]),
      });
      const before = 1 / read(model);
      container.actions.live(write);
      expect(container.stepId).toBe(0);
      expect(1 / read(model)).toBe(before);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/^\[RAVIOLI\] /);
      expect(warn.mock.calls[0][0]).toMatch(path);
    });

    test("an item of an array written -0 over 0: the draft holds it, it is ignored and said", () => {
      const { container, model } = createZeros();
      container.actions.live((data) => {
        data.list[0] = -0;
      });
      expect(container.stepId).toBe(0);
      expect(1 / model.list[0]).toBe(Infinity);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/\/list\/0\b/);
    });

    test("with the warning turned off: nothing is said", () => {
      const { container, model } = createZeros({}, { warnOnIgnoredChanges: false });
      container.actions.live((data) => {
        data.n = -0;
      });
      expect(container.stepId).toBe(0);
      expect(1 / model.n).toBe(Infinity);
      expect(warn).not.toHaveBeenCalled();
    });

    // Only what differs is reported (decided by Daniel on 2026-12-09, a quick
    // fix): another sign is no difference, so it is not written.
    test("with a real change elsewhere: a step, the zero from before is kept, and the change is said", () => {
      const { container, model } = createZeros();
      container.actions.live((data) => {
        data.n = -0;
        data.m = 2;
      });
      expect(container.stepId).toBe(1);
      expect(model.m).toBe(2);
      expect(1 / model.n).toBe(Infinity);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/\/n\b/);
    });

    test("NaN to NaN: no step; NaN to 0: a step", () => {
      const { container } = createZeros({ n: NaN });
      container.actions.live((data) => {
        data.n = NaN;
      });
      expect(container.stepId).toBe(0);
      container.actions.live((data) => {
        data.n = 0;
      });
      expect(container.stepId).toBe(1);
    });
  });

  /**
   * A RegExp or an Error has no place in a model (the rule of the JavaScript
   * profile: keep source and flags, name and message). When one is there all
   * the same, it is compared by them, and Ravioli says it is a type the
   * validators have no word for (provisional, studio, 2026-12-09).
   */
  describe("a RegExp or an Error in the model", () => {
    type Odd = { re: RegExp; error: Error; n: number };
    function createOdd(options?: { warnOnIgnoredChanges?: boolean }) {
      const container = createContainer<Odd>()
        .addAcceptor("live", { mutator: (data, write: (data: Odd) => void) => write(data) })
        .addActions({ live: "live" })
        .create({ re: /a/g, error: new TypeError("one"), n: 0 }, options);
      return { container, model: container.representation as unknown as Odd };
    }
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    test.each([
      ["a RegExp with another source", (data: Odd) => { data.re = /b/g; }],
      ["a RegExp with other flags", (data: Odd) => { data.re = /a/i; }],
      ["an Error whose message changed", (data: Odd) => { data.error.message = "two"; }],
      ["an Error of another name", (data: Odd) => { data.error = new RangeError("one"); }],
    ])("%s: a step", (_, write) => {
      const { container } = createOdd();
      container.actions.live(write);
      expect(container.stepId).toBe(1);
    });

    test("recreated the same: no step, the node from before kept", () => {
      const { container, model } = createOdd();
      const re = model.re;
      const error = model.error;
      container.actions.live((data) => {
        data.re = /a/g;
        data.error = new TypeError("one");
      });
      expect(container.stepId).toBe(0);
      expect(model.re).toBe(re);
      expect(model.error).toBe(error);
    });

    test("a warning names each, once: a type the validators have no word for", () => {
      const { container } = createOdd();
      container.actions.live((data) => {
        data.n = 1;
      });
      container.actions.live((data) => {
        data.n = 2;
      });
      const told = warn.mock.calls.map((call) => call[0]);
      expect(told.filter((line) => /\/re\b/.test(line))).toHaveLength(1);
      expect(told.filter((line) => /\/error\b/.test(line))).toHaveLength(1);
      expect(told[0]).toMatch(/^\[RAVIOLI\] .*validators/);
    });

    test("with the warning turned off: nothing is said", () => {
      const { container } = createOdd({ warnOnIgnoredChanges: false });
      container.actions.live((data) => {
        data.n = 1;
      });
      expect(warn).not.toHaveBeenCalled();
    });
  });

  /**
   * A Map or a Set the spec declares ordered: its order of insertion is part
   * of its content (provisional, studio, 2026-12-09). Until Ravioli reads the
   * spec, the container is told the paths: orderedPaths.
   */
  describe("a Map or a Set declared ordered", () => {
    type Queues = { queue: Map<string, number>; seen: Set<string>; loose: Map<string, number>; rooms: Array<{ queue: Map<string, number> }> };
    function createQueues() {
      const container = createContainer<Queues>()
        .addAcceptor("live", { mutator: (data, write: (data: Queues) => void) => write(data) })
        .addActions({ live: "live" })
        .create(
          {
            queue: new Map([["x", 1], ["y", 2]]),
            seen: new Set(["x", "y"]),
            loose: new Map([["x", 1], ["y", 2]]),
            rooms: [{ queue: new Map([["x", 1], ["y", 2]]) }],
          },
          { orderedPaths: ["/queue", "/seen", "/rooms/0/queue"] }
        );
      return { container, model: container.representation as unknown as Queues };
    }
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    });
    afterEach(() => {
      warn.mockRestore();
    });

    test.each([
      ["a map", (data: Queues) => { data.queue.delete("x"); data.queue.set("x", 1); }],
      ["a set", (data: Queues) => { data.seen.delete("x"); data.seen.add("x"); }],
      ["a map held by an array", (data: Queues) => { data.rooms[0].queue.delete("x"); data.rooms[0].queue.set("x", 1); }],
    ])("%s put in another order: a step, the new order kept, no warning", (_, write) => {
      const { container } = createQueues();
      container.actions.live(write);
      expect(container.stepId).toBe(1);
      expect(warn).not.toHaveBeenCalled();
    });

    test("a map not declared stays without order", () => {
      const { container, model } = createQueues();
      container.actions.live((data) => {
        data.loose.delete("x");
        data.loose.set("x", 1);
      });
      expect(container.stepId).toBe(0);
      expect(Array.from(model.loose.keys())).toEqual(["x", "y"]);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    test("a key written with / or ~ is escaped as a JSON pointer: ~1 and ~0", () => {
      const container = createContainer<{ "a/b": Map<string, number>; "c~d": Set<string> }>()
        .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
        .addActions({ live: "live" })
        .create(
          { "a/b": new Map([["x", 1], ["y", 2]]), "c~d": new Set(["x", "y"]) },
          { orderedPaths: ["/a~1b", "/c~0d"] }
        );
      container.actions.live((data) => {
        data["a/b"].delete("x");
        data["a/b"].set("x", 1);
      });
      expect(container.stepId).toBe(1);
      container.actions.live((data) => {
        data["c~d"].delete("x");
        data["c~d"].add("x");
      });
      expect(container.stepId).toBe(2);
      expect(warn).not.toHaveBeenCalled();
    });

    test("a path which names no Map nor Set: said once, at creation, and no error", () => {
      const container = createContainer<{ list: number[]; n: number }>()
        .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
        .addActions({ live: "live" })
        .create({ list: [1], n: 0 }, { orderedPaths: ["/list", "/nowhere"] });
      container.actions.live((data) => {
        data.n = 1;
      });
      container.actions.live((data) => {
        data.n = 2;
      });
      expect(container.stepId).toBe(2);
      const told = warn.mock.calls.map((call) => call[0]);
      expect(told.filter((line) => /orderedPaths.*\/list\b/.test(line))).toHaveLength(1);
      expect(told.filter((line) => /orderedPaths.*\/nowhere\b/.test(line))).toHaveLength(1);
    });

    test("recreated in the same order: no step", () => {
      const { container } = createQueues();
      container.actions.live((data) => {
        data.queue = new Map([["x", 1], ["y", 2]]);
      });
      expect(container.stepId).toBe(0);
    });
  });

  test("a NAP whose proposal changes nothing ends the chain", () => {
    const log: number[] = [];
    const container = createContainer<{ n: number }>()
      .addAcceptor("set", { mutator: (data, n: number) => { data.n = n; } })
      .addActions({ set: "set" })
      .addStepReaction({
        runOnInit: false,
        do: ({ actions }) => {
          log.push(container.stepId);
          // Proposes the value the model already has.
          actions.set(container.representation.n);
        },
      })
      .create({ n: 0 });
    container.actions.set(1);
    expect(container.stepId).toBe(1);
    expect(log).toEqual([1]);
    // Open again: the next proposal is a step.
    container.actions.set(2);
    expect(container.stepId).toBe(2);
  });
});
