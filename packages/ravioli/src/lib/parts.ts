import { Reason, ReasonCode } from "./api/rejection";

/**
 * A composed proposal keeps the guard of each guarded action it is made of.
 *
 * A composer is handed the actions: a guarded one gives copies of its
 * mutations, marked with its guard, which is asked when the proposal is
 * presented. A mutation written by hand, or spread from a raw function, has no
 * mark and is presented as before.
 */

export type Guard = (context: { controlStates: any[] }) => boolean;

/**
 * The actions an instance was created with. A mark counts only on an instance
 * which has that same table.
 */
type Table = Record<string, any>;

type Mark = { table: Table; name: string; isAllowed: Guard };

const marks = new WeakMap<object, Mark[]>();

/**
 * What an action proposed, copied and marked. What it was given is not. A
 * promise, which has a then and no type, is handed back as it is: it is no
 * mutation.
 */
function mark(proposed: any, by: Mark): any {
  if (Array.isArray(proposed)) {
    return proposed.map((part) => mark(part, by));
  }
  if (
    proposed === null ||
    typeof proposed !== "object" ||
    (typeof proposed.then === "function" && typeof proposed.type !== "string")
  ) {
    return proposed;
  }
  const copy = Object.assign(Object.create(Object.getPrototypeOf(proposed)), proposed);
  marks.set(copy, (marks.get(proposed) || []).concat(by));
  return copy;
}

/**
 * The actions a composer is handed: the raw ones, but for the guarded ones.
 */
export function toComposable(table: Table, guards: Record<string, Guard>): Table {
  const names = Object.keys(guards);
  if (names.length === 0) {
    return table;
  }
  const actions: Table = Object.assign({}, table);
  names.forEach((name) => {
    const action = table[name];
    const by: Mark = { table, name, isAllowed: guards[name] };
    actions[name] = function (this: unknown, ...args: any[]) {
      return mark(action.apply(this, args), by);
    };
  });
  return actions;
}

/**
 * The mutations of a proposal whose action is not allowed now, with why. Each
 * guard is asked once, on a copy of the control states.
 */
export function findUnauthorized(
  proposal: any[],
  table: Table,
  stepId: number,
  controlStates: any[]
): Map<unknown, Reason> | undefined {
  let refused: Map<unknown, Reason> | undefined;
  const asked: Record<string, boolean> = Object.create(null);
  proposal.forEach((mutation) => {
    const chain = marks.get(mutation);
    if (chain === undefined) {
      return;
    }
    for (const { table: of, name, isAllowed } of chain) {
      if (of !== table) {
        continue;
      }
      if (!(name in asked)) {
        asked[name] = !!isAllowed({ controlStates: controlStates.slice() });
        if (!asked[name]) {
          console.warn(
            `Unauthorized action ${name} at step ${stepId} with control states: ${controlStates}`
          );
        }
      }
      if (!asked[name]) {
        refused = refused || new Map();
        refused.set(mutation, {
          code: ReasonCode.unauthorized,
          message: `Unauthorized action ${name} at step ${stepId}.`,
          meta: { action: name, controlStates: controlStates.slice() },
        });
        return;
      }
    }
  });
  return refused;
}
