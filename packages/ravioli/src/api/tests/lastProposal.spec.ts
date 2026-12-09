import { autorun, observe, reaction, runInAction } from "mobx";
import { ProposalOutcome, createContainer } from "../..";

/**
 * What became of the last proposal the model examined (decided by Daniel on
 * 2026-12-09): an observable, beside lastAttempt and stepId. Its outcome is
 * rejected (no guard passed), unchanged (accepted, nothing differs, no step)
 * or stepped (accepted, a step). seq counts the proposals: a gap shows.
 * Keeping a journal is the reader's business: observe sees every one, an
 * autorun the last of a batch.
 */

function createCounter() {
  return createContainer<{ n: number; o: { a: number; b: number } }>()
    .addAcceptor("set", {
      condition: (_, n: number) => n >= 0,
      mutator: (data, n: number) => {
        data.n = n;
      },
    })
    .addAcceptor("swap", {
      mutator: (data) => {
        data.o = { b: data.o.b, a: data.o.a };
      },
    })
    .addActions({ set: "set", swap: "swap" })
    .addStepReaction({
      runOnInit: false,
      // A NAP: after 1, it goes on to 2, then 3.
      when: ({ data }) => data.n > 0 && data.n < 3,
      do: ({ actions, data }) => actions.set(data.n + 1),
    })
    .create({ n: 0, o: { a: 1, b: 2 } }, { warnOnIgnoredChanges: false });
}

describe("lastProposal", () => {
  test("is undefined until the first proposal", () => {
    expect(createCounter().lastProposal).toBeUndefined();
  });

  test("tells the three outcomes, each with the next seq", () => {
    const container = createCounter();
    container.actions.set(-1);
    expect(container.lastProposal).toEqual({ outcome: "rejected", seq: 1, stepId: 0, warnings: [] });
    container.actions.set(0);
    expect(container.lastProposal).toEqual({ outcome: "unchanged", seq: 2, stepId: 0, warnings: [] });
    container.actions.set(3);
    expect(container.lastProposal).toMatchObject({ outcome: "stepped", seq: 3, stepId: 1, warnings: [] });
  });

  test("a step tells its patches", () => {
    const container = createCounter();
    container.actions.set(3);
    expect(container.lastProposal?.patches).toEqual([[{ op: "replace", path: "/n", value: 3 }]]);
  });

  test("tells what the comparison ignored, whatever the console says", () => {
    const container = createCounter();
    container.actions.swap();
    expect(container.lastProposal).toEqual({
      outcome: "unchanged",
      seq: 1,
      stepId: 0,
      warnings: [{ kind: "keyOrder", path: "/o" }],
    });
  });

  test("the attempt stays the one of 1.8.0", async () => {
    const container = createCounter();
    const attempt = await container.attempt.set(0);
    expect(attempt).not.toHaveProperty("changed");
    expect(attempt.status).toBe("accepted");
  });

  test("in one action: observe sees every proposal, in order; an autorun and a reaction the last", () => {
    const container = createCounter();
    const observed: number[] = [];
    let autoruns: number[] = [];
    const reactions: number[] = [];
    const stops: Array<() => void> = [];
    stops.push(observe(container.lastProposalBox, ({ newValue }) => newValue && observed.push(newValue.seq)));
    stops.push(
      autorun(() => {
        const last = container.lastProposal;
        if (last) autoruns.push(last.seq);
      })
    );
    stops.push(reaction(() => container.lastProposal, (last) => last && reactions.push(last.seq)));
    autoruns = [];
    runInAction(() => {
      container.actions.set(-1);
      container.actions.set(0);
      // A NAP chain: 1, then 2, then 3, three steps.
      container.actions.set(1);
    });
    stops.forEach((stop) => stop());
    expect(observed).toEqual([1, 2, 3, 4, 5]);
    expect(autoruns).toEqual([5]);
    expect(reactions).toEqual([5]);
    expect(container.stepId).toBe(3);
  });

  test("proposals which wait are told each in turn", async () => {
    const container = createContainer<{ n: number }>()
      .addAcceptor("set", { mutator: (data, n: number) => { data.n = n; } })
      .addActions({ set: "set" })
      .addStepReaction({
        runOnInit: false,
        awaited: true,
        do: () => new Promise<void>((done) => setTimeout(done, 1)),
      })
      .create({ n: 0 });
    const seqs: Array<[number, string]> = [];
    const stop = observe(container.lastProposalBox, ({ newValue }) => {
      if (newValue) seqs.push([newValue.seq, newValue.outcome]);
    });
    container.actions.set(1);
    container.actions.set(1);
    container.actions.set(2);
    await new Promise((done) => setTimeout(done, 20));
    stop();
    expect(seqs).toEqual([
      [1, "stepped"],
      [2, "unchanged"],
      [3, "stepped"],
    ]);
  });
});

export type Unused = ProposalOutcome;
