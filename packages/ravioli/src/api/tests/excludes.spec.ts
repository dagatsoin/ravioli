import { createContainer } from "../..";

type Model = { door: "open" | "closed" | "locked"; lights: boolean; broken: boolean };

function door(data: Model = { door: "closed", lights: false, broken: false }) {
  return createContainer<Model>()
    .addAcceptor("set", {
      mutator: (m: Model, door: Model["door"]) => {
        m.door = door;
      },
    })
    .addAcceptor("breakIt", {
      mutator: (m: Model) => {
        m.broken = true;
      },
    })
    .addControlState("OPEN", ({ data }) => data.door === "open")
    .addControlState("CLOSED", ({ data }) => data.door === "closed")
    .addControlState("LOCKED", ({ data }) => data.door === "locked");
}

function withActions(factory: any) {
  return factory.addActions({
    open: () => [{ type: "set", payload: "open" }],
    lock: () => [{ type: "set", payload: "locked" }],
    breakIt: "breakIt",
  });
}

describe("exclusions, declared", function () {
  it("should accept three states which are never true together", function () {
    const container = (door() as any)
      .addExclusion(["OPEN", "CLOSED", "LOCKED"])
      .create({ door: "closed", lights: false, broken: false });
    expect(container.controlStates.slice()).toEqual(["CLOSED"]);
  });

  it("should refuse fewer than two names", function () {
    expect(() => (door() as any).addExclusion(["OPEN"]).create({ door: "open" })).toThrowError(
      /two control states at least, got 1/
    );
  });

  it("should refuse an unknown control state, and name it", function () {
    expect(() =>
      (door() as any).addExclusion(["OPEN", "AJAR"]).create({ door: "open" })
    ).toThrowError(/refers to AJAR, which is not a control state/);
  });

  it("should refuse a control state excluded with itself", function () {
    expect(() =>
      (door() as any).addExclusion(["OPEN", "OPEN"]).create({ door: "open" })
    ).toThrowError(/names OPEN twice/);
  });

  it("should refuse a state which implies the other through an and tree", function () {
    const factory = (door() as any)
      .addControlState("OPEN_AND_LIT", { and: ["OPEN", ({ data }: any) => data.lights] })
      .addExclusion(["OPEN", "OPEN_AND_LIT"]);
    expect(() => factory.create({ door: "open", lights: false })).toThrowError(
      /OPEN_AND_LIT implies OPEN: OPEN_AND_LIT could never be true/
    );
  });

  it("should see an implication through an alias and a nested and", function () {
    const factory = (door() as any)
      .addControlState("DOOR_IS_OPEN", "OPEN")
      .addControlState("SHOWN", { and: [{ and: ["DOOR_IS_OPEN", () => true] }, () => true] })
      .addExclusion(["OPEN", "SHOWN"]);
    expect(() => factory.create({ door: "closed" })).toThrowError(/SHOWN implies OPEN/);
  });

  it("should not take an or for an implication unless every branch implies", function () {
    const fine = (door() as any)
      .addControlState("AJAR_OR_OPEN", { or: ["OPEN", () => false] })
      .addExclusion(["CLOSED", "AJAR_OR_OPEN"]);
    expect(() => fine.create({ door: "closed" })).not.toThrow();

    const bad = (door() as any)
      .addControlState("OPEN_OR_ALIAS", { or: ["OPEN", { and: ["OPEN", () => true] }] })
      .addExclusion(["OPEN", "OPEN_OR_ALIAS"]);
    expect(() => bad.create({ door: "closed" })).toThrowError(/OPEN_OR_ALIAS implies OPEN/);
  });

  it("should refuse an exclusion which is already broken at creation", function () {
    const factory = (door() as any)
      .addControlState("ANY", () => true)
      .addExclusion(["CLOSED", "ANY"]);
    expect(() => factory.create({ door: "closed" })).toThrowError(
      /CLOSED and ANY are both true in the initial state, at creation/
    );
  });
});

describe("exclusions, at each step", function () {
  it("should let a run go which never breaks one", function () {
    const container: any = withActions(door()).addExclusion(["OPEN", "CLOSED", "LOCKED"]).create({
      door: "closed",
      lights: false,
      broken: false,
    });
    container.actions.open();
    container.actions.lock();
    expect(container.controlStates.slice()).toEqual(["LOCKED"]);
  });

  it("should throw at the step which breaks one, with the pair, the step and the action", function () {
    const container: any = withActions(door())
      // Wrongly written: it stays true once the door is broken.
      .addControlState("BROKEN_CLOSED", ({ data }: any) => data.broken)
      .addExclusion(["CLOSED", "BROKEN_CLOSED"])
      .create({ door: "closed", lights: false, broken: false });

    expect(() => container.actions.breakIt()).toThrowError(
      /Excluded control states CLOSED and BROKEN_CLOSED are both true at step 1, after the action breakIt \(mutations: breakIt\)/
    );
  });

  it("should keep the previous control states, as a predicate which throws does", function () {
    const container: any = withActions(door())
      .addControlState("BROKEN", ({ data }: any) => data.broken)
      .addExclusion(["CLOSED", "BROKEN"])
      .create({ door: "closed", lights: false, broken: false });

    expect(() => container.actions.breakIt()).toThrow();
    expect(container.controlStates.slice()).toEqual(["CLOSED"]);
  });

  it("should reject the attempt of whoever asked", async function () {
    const container: any = withActions(door())
      .addControlState("BROKEN", ({ data }: any) => data.broken)
      .addExclusion(["CLOSED", "BROKEN"])
      .create({ door: "closed", lights: false, broken: false });

    await expect(container.attempt.breakIt()).rejects.toThrow(
      /CLOSED and BROKEN are both true/
    );
  });

  it("should check several declarations", function () {
    const container: any = withActions(door())
      .addControlState("BROKEN", ({ data }: any) => data.broken)
      .addExclusion(["OPEN", "LOCKED"])
      .addExclusion(["LOCKED", "BROKEN"])
      .create({ door: "locked", lights: false, broken: false });

    expect(() => container.actions.breakIt()).toThrowError(/LOCKED and BROKEN/);
  });

  it("should name the mutations of a proposal which was not made by an action", function () {
    const container: any = door()
      .addControlState("BROKEN", ({ data }: any) => data.broken)
      .addExclusion(["CLOSED", "BROKEN"])
      .create({ door: "closed", lights: false, broken: false });
    expect(() => {
      container.compose([{ type: "breakIt" }]);
    }).toThrowError(/after a proposal \(mutations: breakIt\)/);
  });
});
