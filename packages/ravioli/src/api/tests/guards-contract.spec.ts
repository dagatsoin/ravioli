import { createContainer } from "../..";
import { asAccepted, asDiscarded, settle } from "./helpers";

/**
 * The guards contract, 1.x (GUARDS-CONTRACT.md, G14, C23 and C42): tests 18, 19, 20, 32 and 52.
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

  it("[G14] 1.x: a guarded isAsync action called in the function of compose, of attempt and of a reaction's compose, its guard saying no: when its function returns its list at once, its mutations are rejected UNAUTHORIZED with the action name and mark is applied; when it returns a promise, nothing of it is applied, with the guard saying yes too", async function () {
    const composer = (actions: any) => [actions.mark(), actions.open()];
    // The three entries: a door whose `open` is the given one, locked or not,
    // after one composition of mark and open.
    const entries = [
      async (action: () => unknown, locked: boolean) => {
        const door = createDoorIn(createDoor(undefined, asyncOpen(action)));
        if (locked) door.actions.lock();
        door.compose(composer);
        return door;
      },
      async (action: () => unknown, locked: boolean) => {
        const door = createDoorIn(createDoor(undefined, asyncOpen(action)));
        if (locked) door.actions.lock();
        await door.attempt(composer);
        return door;
      },
      async (action: () => unknown, locked: boolean) => {
        const door = createDoorIn(
          createDoor(({ compose }) => compose(composer), asyncOpen(action))
        );
        if (locked) door.actions.lock();
        door.actions.ping();
        await settle();
        return door;
      },
    ];
    function asyncOpen(action: () => unknown) {
      return { isAsync: true, isAllowed: notWhenLocked, action };
    }
    const rejections = (door: any) => {
      const attempt = asAccepted<any>(door.lastAttempt);
      expect(attempt.accepted.map((m: any) => m.type)).toEqual(["mark"]);
      return attempt.rejected;
    };

    for (const compose of entries) {
      // Its list at once: the guard is asked, as of a synchronous action.
      const listed = await compose(open, true);
      expect(counts(listed)).toEqual([1, 0]);
      const refused = rejections(listed);
      expect(refused.map((r: any) => [r.mutation.type, r.reason.code])).toEqual([
        ["open", "UNAUTHORIZED"],
      ]);
      expect(JSON.stringify(refused[0].reason)).toContain("open");

      // A promise: no mutation, whatever the guard says, and left as it is.
      for (const locked of [true, false]) {
        let returned: Promise<unknown> | undefined;
        const promised = await compose(
          () => (returned = Promise.resolve(open())),
          locked
        );
        await settle();
        expect(counts(promised)).toEqual([1, 0]);
        const unknown = rejections(promised);
        expect(unknown.map((r: any) => r.reason.code)).toEqual([
          "UNKNOWN_ACCEPTOR",
        ]);
        expect(unknown[0].mutation).toBe(returned);
      }
    }
  });

  it("[G14] 1.x: a guarded action whose mutation carries a then function, composed with its guard saying no, is rejected UNAUTHORIZED", async function () {
    const composer = (actions: any) => [actions.mark(), actions.open()];
    // A mutation, not a promise: it has a type.
    const openOptions = {
      isAllowed: notWhenLocked,
      action: () => [{ type: "open", then: () => {} }],
    };
    const expectOpenRefused = (door: any) => {
      expect(counts(door)).toEqual([1, 0]);
      const attempt = asAccepted<any>(door.lastAttempt);
      expect(attempt.accepted.map((m: any) => m.type)).toEqual(["mark"]);
      expect(
        attempt.rejected.map((r: any) => [r.mutation.type, r.reason.code])
      ).toEqual([["open", "UNAUTHORIZED"]]);
    };

    const composed = createDoorIn(createDoor(undefined, openOptions));
    composed.actions.lock();
    composed.compose(composer);
    expectOpenRefused(composed);

    const attempted = createDoorIn(createDoor(undefined, openOptions));
    attempted.actions.lock();
    await attempted.attempt(composer);
    expectOpenRefused(attempted);

    const reacting = createDoorIn(
      createDoor(({ compose }) => compose(composer), openOptions)
    );
    reacting.actions.lock();
    reacting.actions.ping();
    await settle();
    expectOpenRefused(reacting);
  });
});
