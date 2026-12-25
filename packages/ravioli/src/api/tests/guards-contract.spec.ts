import { createContainer } from "../..";
import { asAccepted, asDiscarded, settle } from "./helpers";

/**
 * The guards contract, 1.x (GUARDS-CONTRACT.md, G14 and C23): tests 18, 19, 20 and 32.
 */

type Model = {
  marks: number;
  opens: number;
  pings: number;
  isLocked: boolean;
};

const open = () => [{ type: "open" as const, payload: undefined }];

const notWhenLocked = ({ controlStates }: { controlStates: string[] }) =>
  !controlStates.includes("LOCKED");

/**
 * A door whose `open` is not allowed once locked.
 * @param onPing what the step reaction does after a ping
 * @param openOptions replaces the declaration of `open`
 */
function createDoor(
  onPing?: (handles: { actions: any; compose: any }) => void,
  openOptions?: any
) {
  const factory: any = (createContainer<Model>() as any)
    .addAcceptor("mark", {
      mutator: (data: Model) => {
        data.marks++;
      },
    })
    .addAcceptor("open", {
      mutator: (data: Model) => {
        data.opens++;
      },
    })
    .addAcceptor("ping", {
      mutator: (data: Model) => {
        data.pings++;
      },
    })
    .addAcceptor("lock", {
      mutator: (data: Model) => {
        data.isLocked = true;
      },
    })
    .addControlState("LOCKED", ({ data }: { data: Model }) => data.isLocked)
    .addActions({
      mark: () => [{ type: "mark" }],
      ping: () => [{ type: "ping" }],
      lock: () => [{ type: "lock" }],
      open: openOptions || { isAllowed: notWhenLocked, action: open },
      openSpread: () => [...open()],
    });
  if (onPing) {
    factory.addStepReaction({
      runOnInit: false,
      when: ({ delta }: any) =>
        delta.acceptedMutations.some((m: any) => m.type === "ping"),
      do: onPing,
    });
  }
  return factory;
}

const createDoorIn = (factory: any): any =>
  factory.create({ marks: 0, opens: 0, pings: 0, isLocked: false });

const counts = (door: any) => [
  door.representationRef.current.marks,
  door.representationRef.current.opens,
];

beforeEach(function () {
  jest.spyOn(console, "info").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(function () {
  jest.restoreAllMocks();
});

describe("the guards contract, 1.x", function () {
  it("[G14] 1.x: instance.compose(actions => [actions.mark(), actions.open()]) with open disabled: open rejected, mark applied; the same from attempt and from a reaction", async function () {
    const expectOpenRefused = (door: any) => {
      expect(counts(door)).toEqual([1, 0]);
      const attempt = asAccepted<any>(door.lastAttempt);
      expect(attempt.accepted.map((m: any) => m.type)).toEqual(["mark"]);
      expect(
        attempt.rejected.map((r: any) => [r.mutation.type, r.reason.code])
      ).toEqual([["open", "UNAUTHORIZED"]]);
      expect(JSON.stringify(attempt.rejected[0].reason)).toContain("open");
    };
    const composer = (actions: any) => [actions.mark(), actions.open()];

    const composed = createDoorIn(createDoor());
    composed.actions.lock();
    composed.compose(composer);
    expectOpenRefused(composed);

    const attempted = createDoorIn(createDoor());
    attempted.actions.lock();
    await attempted.attempt(composer);
    expectOpenRefused(attempted);

    const reacting = createDoorIn(
      createDoor(({ compose }) => compose(composer))
    );
    reacting.actions.lock();
    reacting.actions.ping();
    await settle();
    expectOpenRefused(reacting);
  });

  it("[G14] 1.x: the factory given open again after create: the instance, its reactions and compose keep the guard", async function () {
    let react: (handles: { actions: any; compose: any }) => void = () => {};
    const factory = createDoor((handles) => react(handles));
    const door = createDoorIn(factory);
    factory.addActions({ open });
    door.actions.lock();

    door.actions.open();
    door.compose((actions: any) => [actions.open()]);
    await door.attempt.open();
    await door.attempt((actions: any) => [actions.open()]);
    expect(counts(door)).toEqual([0, 0]);

    react = ({ actions }) => actions.open();
    door.actions.ping();
    await settle();
    expect(counts(door)).toEqual([0, 0]);

    react = ({ compose }) => compose((actions: any) => [actions.open()]);
    door.actions.ping();
    await settle();
    expect(counts(door)).toEqual([0, 0]);
  });

  it("[G14] 1.x: a guarded action whose function calls an action that steps is asked again", async function () {
    let door: any;
    door = createDoorIn(
      createDoor(undefined, {
        isAllowed: notWhenLocked,
        action: () => {
          door.actions.lock();
          return open();
        },
      })
    );

    const attempt = asDiscarded<any>(await door.attempt.open());

    expect(door.representationRef.current.isLocked).toBe(true);
    expect(counts(door)).toEqual([0, 0]);
    expect(attempt.reason.code).toBe("UNAUTHORIZED");
  });

  it("[G14] 1.x: a list written by hand and an action that spreads open() are applied as before; the guard cannot change the control states it is handed; a guarded name declared again without a guard warns", async function () {
    const written = createDoorIn(createDoor());
    written.actions.lock();
    written.compose([[{ type: "open" }]]);
    written.actions.openSpread();
    expect(counts(written)).toEqual([0, 2]);

    const forging = createDoorIn(
      createDoor(undefined, {
        isAllowed: ({ controlStates }: { controlStates: string[] }) => {
          controlStates.splice(0, controlStates.length, "FORGED");
          // A no: no step, which would compute the control states again.
          return false;
        },
        action: open,
      })
    );
    forging.actions.lock();
    forging.actions.open();
    expect(forging.controlStates.slice()).toEqual(["LOCKED"]);
    forging.compose((actions: any) => [actions.open()]);
    expect(forging.controlStates.slice()).toEqual(["LOCKED"]);

    const factory = createDoor();
    const warn = console.warn as jest.Mock;
    warn.mockClear();
    factory.addActions({ open });
    expect(warn.mock.calls).toHaveLength(1);
    const line = warn.mock.calls[0].join(" ");
    expect(line).toContain("open");
    expect(line).toContain("isAllowed");
    // The override stands, as before.
    const overridden = createDoorIn(factory);
    overridden.actions.lock();
    overridden.actions.open();
    expect(counts(overridden)).toEqual([0, 1]);
  });
});
