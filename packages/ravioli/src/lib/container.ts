import { untracked } from "mobx";
import { Container, ContainerFactory } from "..";
import {
  Acceptor,
  Mutation,
  MutationName
} from "./api/acceptor";
import {
  ActionContext,
  ActionDeclaration,
  ActionOptions,
  ActionDeclarations,
  SyncAction
} from "./api/action";
import { ToLiteral } from "./api/helpers.type";
import { ControlStatePredicate } from "./api/predicate";
import {
  Proposal,
  SAMLoop,
  Step,
  TaggedProposal
} from "./api/presentable";
import { Origin } from "./origin";
import { Guard } from "./parts";
import { Instance } from "./instance"
import { StepReaction } from "./api/stepReaction";
import { StaticTransformation, Transformation } from "./api/transformer";
import { ReasonCode } from "./api/rejection";
import { validateControlStatePredicates } from "./controlState";
import { Exclusion, validateExclusions } from "./excludes";

/**
 * What an action is bound to: the step it is called at, and the loop which
 * presents its proposal.
 */
type Loop = Pick<Container<any, any, any, any>, "stepId" | "controlStates"> & SAMLoop;

export interface ContainerOption {
  /**
   * Initial step number for the container.
   * Useful for hydrating a container from persisted state.
   * Defaults to 0.
   */
  initialStepId?: number;
  /**
   * Whether Ravioli says on the console, with the path, what the comparison
   * of a step ignores or does not know. Defaults to true. It says:
   * - the keys of an object put in another order;
   * - the entries of a Map, or the members of a Set, put in another order,
   *   unless its path is in orderedPaths (there it is a change);
   * - a zero whose sign changed;
   * in each of these cases when nothing else changed: no step is taken, and
   * the model keeps what it had (the order, the zero with its sign);
   * - a RegExp or an Error in the model, a type the validators (TLA+, Z3)
   *   have no word for, compared by its source and flags, or by its kind,
   *   name and message: said once for each path.
   */
  warnOnIgnoredChanges?: boolean;
  /**
   * The paths of the maps and sets whose order of insertion is part of their
   * content, as a JSON pointer writes them: `["/queue", "/rooms/0/queue"]`.
   * Another order there is a change, and a step. Everywhere else a map or a
   * set has no order, as an object: another order alone changes nothing.
   * What the spec will declare, until Ravioli reads it.
   */
  orderedPaths?: string[];
}

export class Factory<
  MODEL,
  MUTATIONS extends Mutation<any, any> = { type: never; payload: never },
  CONTROL_STATES extends string = never,
  ACTIONS = never,
  REPRESENTATION = MODEL
> implements
    ContainerFactory<
      MODEL,
      MUTATIONS,
      CONTROL_STATES,
      ACTIONS,
      REPRESENTATION
    > {
  
      
  public acceptors: Record<
    string,
    Acceptor<MODEL, MUTATIONS>
    > = {};
  public controlStatePredicates: Array<
    [CONTROL_STATES, ControlStatePredicate<MODEL, MUTATIONS, CONTROL_STATES>]
  > = [];
  /**
   * The control states which are never true together, by declaration.
   */
  public exclusions: Array<Exclusion<CONTROL_STATES>> = [];
  public transformer?: Transformation<MODEL, CONTROL_STATES>;
  public staticTransformer?: StaticTransformation<MODEL, ACTIONS>;
  public wrapedActions: Record<keyof ActionDeclarations<CONTROL_STATES, MUTATIONS>, (instance: Loop, origin?: Origin) => (...args: any) => unknown> = {};
  public originalActions: ActionDeclarations<CONTROL_STATES, MUTATIONS> = {};
  /**
   * The guards of the synchronous guarded actions, for a composed proposal.
   */
  private actionGuards: Record<string, Guard> = {};

  private packagedActions: ActionDeclarations<CONTROL_STATES, MUTATIONS> = {};
  private stepReactions: Array<StepReaction<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>> = [];
  
  constructor() {}

  get Mutations(): MUTATIONS {
    throw new Error("Mutations property is for typing purpose only. Don't use it.")
  }

  addAcceptor<N extends string, M extends Acceptor<MODEL, any>>(
    name: N,
    acceptor: M
  ): any {
    if (this.acceptors[name]) {
      throw new Error(
        `This component has already an acceptor bound to ${name}`
      );
    }
    this.acceptors[name] = acceptor
    return this;
  }

  /**
   * @deprecated Renamed `addControlState` in 1.8.
   */
  addControlStatePredicate<I extends string>(
    id: I,
    predicate: ControlStatePredicate<MODEL, MUTATIONS, CONTROL_STATES | ToLiteral<I>>
  ): any {
    return this.addControlState(id, predicate);
  }

  addControlState<I extends string>(
    id: I,
    predicate: ControlStatePredicate<MODEL, MUTATIONS, CONTROL_STATES | ToLiteral<I>>
  ): any {
    if (this.controlStatePredicates.some(([_id]) => (id as any) === _id)) {
      throw new Error(
        `This component has already a control state called ${id}`
      );
    }
    this.controlStatePredicates.push([id as any, predicate as any]);
    return this;
  }

  addExclusion(states: CONTROL_STATES[]): any {
    // Copied: the list the caller holds can not change what was declared.
    this.exclusions.push(Array.isArray(states) ? states.slice() : states);
    return this;
  }

  addActions<P extends ActionDeclarations<CONTROL_STATES, MUTATIONS>>(
    actions: P
  ): any {
    warnDroppedGuards(this.packagedActions, actions);
    this.originalActions = {};
    this.packagedActions = { ...this.packagedActions, ...actions };
    this.wrapedActions = {};
    this.actionGuards = {};
    Object.keys(this.packagedActions).map((k) => {
      const actionPackage = this.packagedActions[k];
      if (
        isConfigurableAction(actionPackage) &&
        !actionPackage.isAsync &&
        actionPackage.isAllowed
      ) {
        this.actionGuards[k] = actionPackage.isAllowed as any;
      }

      if (isMutationShortcut<MUTATIONS>(actionPackage)) {
        // The action is just a shortcut to an acceptor with the same name.
        // Wrap the acceptor mutator in an synchronous action.
        const action = (payload: any): Mutation<any, any>[] => [
          { type: actionPackage, payload },
        ];
        this.originalActions[k] = action;
        this.wrapedActions[k] = toSyncAction(
          k,
          (payload: any): Mutation<any, any>[] => [
            { type: actionPackage, payload },
          ]
        );
      } else if (isSyncAction(actionPackage)) {
        this.originalActions[k] = actionPackage;
        this.wrapedActions[k] = toSyncAction(
          k,
          actionPackage
        );
      } else if (isConfigurableAction(actionPackage)) {
        this.originalActions[k] = actionPackage.action;
        this.wrapedActions[k] = actionPackage.isAsync
          ? actionPackage.isCancelable
            ? toCancelableAsyncAction(
                actionPackage.action,
                actionPackage.isAllowed as any
              )
            : toAsyncAction(
                k,
                actionPackage.action,
                actionPackage.isAllowed as any
              )
          : toSyncAction(
              k,
              actionPackage.action,
              actionPackage.isAllowed as any
            );
      }
    });
    return this;
  }

  setRepresentation<C extends Transformation<MODEL, CONTROL_STATES>>(transformer: C): any {
    this.transformer = transformer;
    return this;
  }

  /**
   * @deprecated Renamed `setRepresentation` in 1.8.
   */
  addTransformation<C extends Transformation<MODEL, CONTROL_STATES>>(transformer: C): any {
    return this.setRepresentation(transformer);
  }

  setStaticRepresentation<C extends StaticTransformation<MODEL, ACTIONS>>(transformer: C): any {
    this.staticTransformer = transformer;
    return this
  }

  /**
   * @deprecated Renamed `setStaticRepresentation` in 1.8.
   */
  addStaticTransformation<C extends StaticTransformation<MODEL, ACTIONS>>(transformer: C): any {
    return this.setStaticRepresentation(transformer);
  }

  addStepReaction(reaction: StepReaction<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>): any {
    this.stepReactions.push(reaction);
    return this;
  }

  create(
    initialValue: MODEL,
    options?: ContainerOption
  ): Container<
    MODEL,
    MUTATIONS,
    CONTROL_STATES,
    ACTIONS,
    REPRESENTATION
  > {
    // Refuse a broken control state tree here, while the stack still points at
    // the declaration. A forward reference is legal, so it can not be done
    // earlier than this.
    validateControlStatePredicates(this.controlStatePredicates);
    validateExclusions(this.controlStatePredicates, this.exclusions);

    const instance = new Instance(initialValue, this.stepReactions, this, options, this.actionGuards)

    // Called, not read, as an action is: an autorun which jumps does not
    // come to depend on what the reactions which replay the jump read.
    const restore = (step: Step<MODEL, MUTATIONS, CONTROL_STATES>) => untracked(() => instance.restore(step));

    return {
      get stepId() { return instance.stepId },
      get lastAttempt() { return instance.lastAttempt },
      get lastProposal() { return instance.lastProposalBox.get() },
      lastProposalBox: instance.lastProposalBox,
      actions: instance.actions,
      controlStates: instance.controlStates,
      get representation() { return instance.representation },
      representationRef: instance.representationRef,
      compose: instance.compose,
      attempt: instance.attempt,
      restore,
      // The same function: rollback is the name restore had before 1.8.
      rollback: restore,
      reset: (data) => untracked(() => instance.reset(data)),
    };
  }
}

function isSyncAction(
  actionPackage: ActionDeclaration<any, any>
): actionPackage is SyncAction<any> {
  return typeof actionPackage === "function";
}

function isConfigurableAction(
  actionPackage: ActionDeclaration<any, any>
): actionPackage is ActionOptions<any, any> {
  return typeof actionPackage === "object";
}

function isMutationShortcut<M extends Mutation<any, any>>(
  actionPackage: ActionDeclaration<any, M>
): actionPackage is MutationName<M> {
  return typeof actionPackage === "string";
}



/**
 * An action declared again replaces the earlier one, its guard included. When
 * the new one has no guard, that is said: one warning, one line for each name.
 */
function warnDroppedGuards(
  declared: Record<string, ActionDeclaration<any, any>>,
  added: Record<string, ActionDeclaration<any, any>>
) {
  const isGuarded = (action: ActionDeclaration<any, any>) =>
    isConfigurableAction(action) && !!action.isAllowed;
  const lines = Object.keys(added)
    .filter(
      (name) =>
        Object.prototype.hasOwnProperty.call(declared, name) &&
        isGuarded(declared[name]) &&
        !isGuarded(added[name])
    )
    .map(
      (name) =>
        `[RAVIOLI] Action ${name} was declared with a guard (isAllowed) and is declared again without one: its guard is dropped.`
    );
  if (lines.length) {
    console.warn(lines.join("\n"));
  }
}

/**
 * The action was refused by its own auth predicate: the proposal is never presented
 * to the model. Report it on the instance so the refusal is not console only.
 */
function reportUnauthorized(
  instance: Loop,
  actionName: string,
  origin?: Origin
) {
  instance.discardProposal({
    code: ReasonCode.unauthorized,
    message: `Unauthorized action ${actionName} at step ${instance.stepId}.`,
    meta: {
      action: actionName,
      controlStates: instance.controlStates.slice(),
    },
  }, origin);
}

/**
 * An action is presented only if it is allowed in the state it is presented
 * in. The same check is made when it is called, once it resolved when it is
 * asynchronous, and when its turn comes when its proposal had to wait: it goes
 * with the proposal.
 */
function toGate(
  instance: Loop,
  actionName: string,
  authPredicate: ((actionContext: ActionContext) => boolean) | undefined,
  origin?: Origin
) {
  const isAllowed = function () {
    // No action is called from inside the presentation of a proposal.
    if (instance.refuseIfLocked(origin)) {
      return false;
    }
    // A copy: a guard reads the control states, it does not write them.
    if (!authPredicate || authPredicate({ controlStates: instance.controlStates.slice() })) {
      return true;
    }
    console.warn(
        `Unauthorized action ${actionName} at step ${instance.stepId} with control states: ${instance.controlStates}`
    );
    reportUnauthorized(instance, actionName, origin);
    return false;
  };
  return { isAllowed, origin: { ...origin, isAllowed, action: actionName } };
}

/**
 * An action is called, it is not read. Calling one reads the step id, to tag
 * its proposal, and the control states, to know whether it is allowed:
 * whoever calls it from an autorun of MobX must not come to depend on them,
 * and run again at each step.
 */
function unobserved<F extends (...args: any[]) => any>(call: F): F {
  const unobservedCall = (...args: any[]) => untracked(() => call(...args));
  return unobservedCall as F;
}

function toSyncAction<A extends (...args: any[]) => any>(
  name: string,
  action: A,
  authPredicate?: (actionContext: ActionContext) => boolean
) {
  return function(instance: Loop, origin?: Origin) {
      return unobserved(function (...args: Parameters<A>): Proposal<any> | undefined {
          const gate = toGate(instance, name, authPredicate, origin);
          // Check auth
          if (!gate.isAllowed()) {
              return;
          }
          const calledAt = instance.moment;
          const mutations = action(...args);
          // The function moved the container: what allowed it may be gone.
          if (authPredicate && instance.moment !== calledAt && !gate.isAllowed()) {
              return;
          }
          const proposal: TaggedProposal = Object.assign(mutations, {
              stepId: instance.stepId,
          });
          instance.startStep(proposal, gate.origin);
      })
  }
}


/**
* Used when an action call and its proposal presentation occurs at different steps.
* Eg. Fetching some data
*/
function toAsyncAction<A extends (...args: any[]) => any>(
  name: string,
  action: A,
  authPredicate?: (actionContext: ActionContext) => boolean
) {
  return function(instance: Loop, origin?: Origin) {
      return unobserved(async function (...args: Parameters<A>): Promise<void> {
      const gate = toGate(instance, name, authPredicate, origin);
      // Check auth
      if (!gate.isAllowed()) {
          return;
      }
      const proposal: TaggedProposal = Object.assign(await action(...args), {
          stepId: instance.stepId,
      });
      // Check auth again
      // Maybe the app as reached a step where this action is
      // no more allowed
      if (!gate.isAllowed()) {
          return;
      }
      instance.startStep(proposal, gate.origin);
      });
  }
}

/**
 * Used when more than a mix of sync and async action can occurs during a step. The one which first presents its proposal wins.
 * Eg.
 *   Actions.asyncSave()
 *   // Waiting for save... Ho no, a typo!
 *   Actions.syncCancel() <-- this one will present its proposal first, the proposal of asyncSave will be ignored.
 */
function toCancelableAsyncAction<A extends (...args: any[]) => any>(
  action: A,
  authPredicate?: (actionContext: ActionContext) => boolean
) {
  return function(instance: Loop, origin?: Origin) {
      return unobserved(async function (...args: Parameters<A>): Promise<void> {
      const gate = toGate(instance, action.name, authPredicate, origin);
      // Check auth
      if (!gate.isAllowed()) {
          return;
      }
      // Preserve the step id during which the action call occured.
      // It will be used to determinate, after the action resolving, if this proposal is still valid.
      const stepId = instance.stepId;
      // A step id comes back when a step is taken back. The moment does not:
      // it tells whether anything happened since the call, a return included.
      const calledAt = instance.moment;
      const proposal: TaggedProposal = Object.assign(await action(...args), {
          stepId,
      });
      instance.startStep(proposal, { ...gate.origin, calledAt });
      });
  }
}