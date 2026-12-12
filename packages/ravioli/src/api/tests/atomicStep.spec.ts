import { createContainer } from "../..";

/**
 * A step is all or nothing. The acceptors write a draft of the model (a plain
 * copy MobX does not see); the draft is reported in the model once the last
 * acceptor has run; the step reactions run after that. These tests say what
 * becomes of the model, of the step and of the reactions when an acceptor
 * throws in the middle of a proposal, and in which order a step which holds
 * happens.
 */
type Model = { a: number; b: number; list: number[]; nested: { n: number } };

const initial = (): Model => ({ a: 0, b: 0, list: [], nested: { n: 0 } });

function create(log: string[] = [], boom: { on: boolean } = { on: true }) {
  return createContainer<Model>()
    .addAcceptor("setA", {
      mutator: (data, n: number) => {
        data.a = n;
        data.list.push(n);
        data.nested.n = n;
      },
    })
    .addAcceptor("setB", {
      mutator: (data, n: number) => {
        data.b = n;
        if (boom.on && n < 0) throw new Error("setB broke");
      },
    })
    .addActions({
      both: (n: number) => [
        { type: "setA", payload: n },
        { type: "setB", payload: n },
      ],
    } as any)
    .addStepReaction({
      runOnInit: false,
      do: ({ data }) => {
        log.push(`reaction saw a=${data.a} b=${data.b}`);
      },
    })
    .create(initial()) as any;
}

describe("a step is atomic", function () {
  beforeEach(function () {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(function () {
    jest.restoreAllMocks();
  });

  it("should leave the model as it was when the second acceptor throws after the first wrote", function () {
    const log: string[] = [];
    const container = create(log);
    container.actions.both(1);
    const before = JSON.parse(JSON.stringify(container.representation));
    const listBefore = container.representation.list;
    const nestedBefore = container.representation.nested;
    const stepBefore = container.stepId;
    log.length = 0;

    expect(() => container.actions.both(-1)).toThrow("setB broke");

    expect(JSON.parse(JSON.stringify(container.representation))).toEqual(before);
    // The nodes of the model are the ones of before, not copies.
    expect(container.representation.list).toBe(listBefore);
    expect(container.representation.nested).toBe(nestedBefore);
    expect(container.stepId).toBe(stepBefore);
    expect(log).toEqual([]);
  });

  it("should take the next step from the state before the failure", function () {
    const log: string[] = [];
    const container = create(log);
    container.actions.both(1);
    expect(() => container.actions.both(-1)).toThrow();
    container.actions.both(2);
    expect(JSON.parse(JSON.stringify(container.representation))).toEqual({ a: 2, b: 2, list: [1, 2], nested: { n: 2 } });
    expect(container.stepId).toBe(2);
  });

  it("should reject the attempt of whoever asked, with nothing written", async function () {
    const container = create();
    container.actions.both(1);
    await expect(container.attempt.both(-1)).rejects.toThrow("setB broke");
    expect(container.representation.a).toBe(1);
    expect(container.representation.list).toEqual([1]);
  });

  it("should write every acceptor of a step which holds, then run the reactions", function () {
    const log: string[] = [];
    const container = create(log);
    container.actions.both(3);
    expect(JSON.parse(JSON.stringify(container.representation))).toEqual({ a: 3, b: 3, list: [3], nested: { n: 3 } });
    // The reaction ran after both acceptors, and read the whole step.
    expect(log).toEqual(["reaction saw a=3 b=3"]);
  });

  it("should show nothing of a step before the last acceptor has run", function () {
    const seen: number[] = [];
    const container: any = createContainer<Model>()
      .addAcceptor("setA", {
        mutator: (data, n: number) => {
          data.a = n;
        },
      })
      .addAcceptor("peek", {
        mutator: (data, _: number) => {
          // What the model holds, read from outside while the step is on.
          seen.push(container.representation.a);
        },
      })
      .addActions({
        both: (n: number) => [
          { type: "setA", payload: n },
          { type: "peek", payload: n },
        ],
      } as any)
      .create(initial());
    container.actions.both(5);
    expect(seen).toEqual([0]);
    expect(container.representation.a).toBe(5);
  });

  it("should keep the step of a reaction apart: the step which started it stays when the reaction's step fails", function () {
    // Ravioli takes each proposal of a reaction for a step of its own. This is
    // the difference with the study kernel, which takes the whole cascade
    // for one step (PROTOCOLE.md of the study, § 29.2).
    const container: any = createContainer<Model>()
      .addAcceptor("setA", {
        mutator: (data, n: number) => {
          data.a = n;
        },
      })
      .addAcceptor("setB", {
        mutator: (data, n: number) => {
          data.b = n;
          throw new Error("the reaction's step broke");
        },
      })
      .addActions({ setA: "setA" })
      .addStepReaction({
        runOnInit: false,
        when: ({ data }) => data.a === 1 && data.b === 0,
        do: ({ compose }) => {
          (compose as any)([{ type: "setB", payload: 9 }]);
        },
      })
      .create(initial());
    container.actions.setA(1);
    expect(container.representation.a).toBe(1);
    expect(container.representation.b).toBe(0);
    expect(container.stepId).toBe(1);
    // The container is open again.
    container.actions.setA(2);
    expect(container.representation.a).toBe(2);
  });

  it("should write the model before it throws for an exclusion which broke: the one path which does not take the step back", function () {
    // Documented, not wished for: a broken exclusion is a mistake of the
    // program which declares it, said at the step which breaks it (see
    // excludes.spec.ts). It is not a failure of an acceptor.
    const container: any = createContainer<Model>()
      .addAcceptor("setA", {
        mutator: (data, n: number) => {
          data.a = n;
        },
      })
      .addActions({ setA: "setA" })
      .addControlState("P", ({ data }) => data.a >= 1)
      .addControlState("Q", ({ data }) => data.a >= 1)
      .addExclusion(["P", "Q"])
      .create(initial());
    expect(() => container.actions.setA(1)).toThrow(/Excluded control states/);
    expect(container.representation.a).toBe(1);
    expect(container.controlStates.slice()).toEqual([]);
  });
});
