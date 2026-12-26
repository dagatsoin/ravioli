import { IObservable, IObservableArray, IObservableValue, isObservableMap, isObservableSet, observable, runInAction, untracked } from "mobx";
import { Container } from "../api";
import { Acceptor, Mutation } from "./api/acceptor";
import { IProposalBuffer, Proposal, SAMLoop, Step, TaggedProposal } from "./api/presentable";
import { Author, Origin, ReactionPass } from "./origin";
import { StepReaction } from "./api/stepReaction";
import { Factory, ContainerOption } from "./container";
import { getControlStates } from "./controlState";
import { findViolation, toViolation } from "./excludes";
import { derivate, reconcile } from "./derivate";
import { IProposalQueue, WaitingProposal, createNAPProposalBuffer, createProposalQueue } from "./proposalBuffer";
import { Patch } from "./api/patch";
import { IStepRecorder, StepPatches, createStepRecorder } from "./stepRecorder";
import { AttemptCall, Compose } from "./api/composer";
import { Attempt, Reason, Rejection, ReasonCode, toReason } from "./api/rejection";
import { Comparison, Ignored, Snapshot, isSame, snapshot, tellIgnored } from "./sameState";
import { Draft, inDraft, report, toDraft } from "./draft";
import { ProposalOutcome, ProposalWarning } from "./api/proposalOutcome";
import { Guard, findUnauthorized, toComposable } from "./parts";

export class Instance<
    MODEL,
    MUTATIONS extends Mutation<any, any> = { type: never; payload: never },
    CONTROL_STATES extends string = never,
    ACTIONS = never,
    REPRESENTATION = MODEL
> implements Omit<Container<
  MODEL,
  MUTATIONS,
  CONTROL_STATES,
  ACTIONS,
  REPRESENTATION
>, "rollback">, SAMLoop {
    public actions: ACTIONS = {} as ACTIONS;
    public representationRef: {
        current: REPRESENTATION & IObservable;
      } = {
        current: undefined as any as REPRESENTATION & IObservable,
    };
    public get representation(): REPRESENTATION & IObservable {
        return this.representationRef.current;
    }

    constructor(
        data: MODEL,
        reactions: Array<StepReaction<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>>,
        private factory: Factory<
            MODEL,
            MUTATIONS,
            CONTROL_STATES,
            ACTIONS,
            REPRESENTATION
        >,
        private options?: ContainerOption,
        actionGuards: Record<string, Guard> = {},
    ){
        // The action tables as they are now: the factory can be given other
        // actions later, the instance keeps those of its creation.
        this.wrapedActions = factory.wrapedActions
        this.originalActions = factory.originalActions
        this.actionGuards = actionGuards
        this.hasGuards = Object.keys(actionGuards).length > 0
        // Initialize stepId (can be hydrated from persisted state)
        this._stepId = observable.box(options?.initialStepId ?? 0);

        // The data is now observable
        // ISSUE: do we need make it observable?
        this.data  = (observable(data as Record<string, unknown>) as unknown) as MODEL;

        this.stepReactions = [...reactions]

        // Only a reaction reads the patches of a step, and only the failure of
        // one takes a step back. Without any, the model is not listened to.
        if (reactions.length) {
          this.stepRecorder = createStepRecorder(this.data as unknown as object)
        }

        // Bind action to instance
        Object.keys(factory.wrapedActions).map((k) => {
            const key = k as keyof ACTIONS
            (this.actions[key] as any) = factory.wrapedActions[k](this)
        })

        // Get the initial control states
        this.currentControlStates.replace(
            getControlStates<CONTROL_STATES>({
            data: this.data,
            acceptedMutations: [],
            previousControlStates: [],
            controlStatePredicates: this.factory.controlStatePredicates,
            })
        );
        const initialViolation = findViolation<CONTROL_STATES>(this.currentControlStates.slice(), this.factory.exclusions);
        if (initialViolation !== undefined) {
          throw toViolation(initialViolation, "in the initial state, at creation");
        }

        // Init representation
        if (!!this.factory.staticTransformer || !!this.factory.transformer) {
          // The instance has a static tranformation, only computed once.
          if (this.factory.staticTransformer) {
            this.representationRef.current = this.factory.staticTransformer({data: this.data, actions: this.actions })
          } else if (this.factory.transformer){
            this.representationRef.current = observable(this.factory.transformer({data: this.data, controlStates: this.currentControlStates}));
          }
        }
        // Or assign the model as the representation one for all.
        else {
            this.representationRef.current = (this.data as any) as REPRESENTATION & IObservable
        }

        this.checkOrderedPaths();

        // Run the reactions
        this.react({ data: this.data, delta: this.toCreationDelta() }, true)
    }

    /**
     * A path of orderedPaths which names no Map nor Set in the model as it is
     * created is said once, on the console: a mistake, most of the time. It
     * stays in the list: what comes to be there later is ordered.
     */
    private checkOrderedPaths(): void {
      if (this.options?.warnOnIgnoredChanges === false) {
        return;
      }
      (this.options?.orderedPaths ?? []).forEach((path) => {
        const found = atPointer(this.data, path);
        const isCollection =
          found instanceof Map || found instanceof Set || isObservableMap(found) || isObservableSet(found);
        if (!isCollection) {
          console.warn(
            `[RAVIOLI] orderedPaths names ${path}, which is ${found === undefined ? "nowhere" : "no Map nor Set"} in the model it was created with: only a Map or a Set has an order to keep.`
          );
        }
      });
    }
    private data: MODEL;
    private wrapedActions: Factory<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>["wrapedActions"];
    private originalActions: Factory<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>["originalActions"];
    private actionGuards: Record<string, Guard>;
    private hasGuards: boolean;
    /** What a composer is handed, made at its first use. */
    private composable?: Record<string, any>;
    private stepRecorder?: IStepRecorder;
    public stepReactions: Array<StepReaction<MODEL, MUTATIONS, CONTROL_STATES, ACTIONS, REPRESENTATION>> = [];
    private disposeReaction(effect: StepReaction<any, any, any, any, any>["do"]) {
      const index = this.stepReactions.findIndex((r) => r.do === effect)
      if (index > -1 ) {
        this.stepReactions.splice(index, 1)
        return true
      }
      return false
    }
    private _stepId: IObservableValue<number>;
    public get stepId(): number {
      return this._stepId.get();
    }
    /**
     * A step id comes back to a value it had with a restore, a reset or a step
     * which is taken back. The moment counts the steps and the jumps, so it
     * never does: it tells whether anything happened since it was read.
     */
    private _moment = 0;
    public get moment(): number {
      return this._moment;
    }

    /**
     * The outcome of the last step attempt.
     * It is written on each presented proposal, accepted or not, and is undefined
     * until the first attempt. It is a MobX observable: use it to display why
     * something was refused. It is NOT the error state of your app, which belongs
     * to the model as any other data.
     */
    private _lastAttempt: IObservableValue<Attempt<MUTATIONS> | undefined> = observable.box(
      undefined,
      { deep: false }
    );
    public get lastAttempt(): Attempt<MUTATIONS> | undefined {
      return this._lastAttempt.get();
    }

    /**
     * A proposal was refused before reaching the model. No step, no reaction.
     */
    public discardProposal(reason: Reason, origin?: Origin<MUTATIONS>): void {
      const stepId = this._stepId.get();
      const attempt: Attempt<MUTATIONS> = {
        status: "discarded",
        stepId,
        attemptedAt: stepId,
        reason,
      };
      try {
        runInAction(() => {
          this._lastAttempt.set(attempt);
        });
      } finally {
        // Whatever an observer of the last attempt throws.
        origin?.author?.tell(attempt);
      }
    }

    private currentControlStates: IObservableArray<CONTROL_STATES> = observable([]);
    public get controlStates(): CONTROL_STATES[] {
        return this.currentControlStates;
      }

    private NAPproposalBuffer: IProposalBuffer<any> = createNAPProposalBuffer<any>();
    /**
     * What was presented while the container was busy, by somebody else than
     * the reactions of the step it was busy with.
     */
    private waitingProposals: IProposalQueue<MUTATIONS> = createProposalQueue<MUTATIONS>();
    /**
     * The reaction pass which keeps the container closed: from the moment a
     * step is accepted until its reactions, and the steps they start, are done.
     */
    private pass?: Pass<MUTATIONS, CONTROL_STATES>;
    /**
     * The pass of the reaction which is running right now. Whatever that
     * reaction calls to present a proposal meanwhile, the proposal is its own.
     */
    private reacting?: Pass<MUTATIONS, CONTROL_STATES>;
    private isTakingTurns = false;
    private get isBusy(): boolean {
      return this.pass !== undefined || this.isTakingTurns;
    }

    /**
     * A step reaction pass did not run to the end. The step itself stands, its
     * consequences do not. Report it on the last attempt rather than throwing:
     * the caller never awaited the reaction pass and can not catch it.
     */
    private reportUnsettled(pass: Pass<MUTATIONS, CONTROL_STATES>, reason: Reason): void {
      console.error(`[RAVIOLI] ${reason.message}`);
      // The first reason is the one which is told.
      if (pass.toTell !== undefined && pass.toTell.attempt.settled) {
        pass.toTell.attempt = { ...pass.toTell.attempt, settled: false, reason };
      }
      // The pass of the creation, of a restore or of a reset reacts to no
      // step: it has no attempt to report on, and must not report on another's.
      const attempt = pass.step?.attempt;
      if (attempt === undefined || this._lastAttempt.get() !== attempt) {
        return;
      }
      runInAction(() => {
        this._lastAttempt.set({ ...attempt, settled: false, reason });
      });
    }

    /**
    * Agreggate proposal of multiple actions for the same step.
    */
    public compose: Compose<ACTIONS, MUTATIONS> = (composer) => {
      // Called, not read: an autorun which composes does not come to depend
      // on the step id its proposal is tagged with.
      untracked(() => this.startStep(this.toTaggedProposal(composer)));
    };

    /**
     * Present a proposal and tell its author what became of it, once nothing
     * can change it anymore.
     *
     * It is not what the actions return: a reaction written
     * `do: ({ actions }) => actions.heal()` hands back what the action returns,
     * and an awaited one would wait for a step which waits for it.
     */
    public attempt: AttemptCall<ACTIONS, MUTATIONS> = this.toAttempt();

    private toAttempt(): AttemptCall<ACTIONS, MUTATIONS> {
      const call = (composer: Parameters<Compose<ACTIONS, MUTATIONS>>[0]) =>
        this.ask((origin) => this.startStep(this.toTaggedProposal(composer), origin));
      // Bound: a bound function has no prototype, even once compiled to ES5,
      // and an action can be called `prototype` as well.
      const attempt = call.bind(undefined);
      Object.keys(this.factory.wrapedActions)
        // A function which has a then is taken for a promise: an async
        // function which hands attempt back would call that action, and
        // never resolve.
        .filter((name) => name !== "then")
        .forEach((name) => {
          // The action the container was created with, as on `actions`: the
          // factory can be given another one under that name later.
          const action = this.factory.wrapedActions[name];
          // Defined, not assigned: an action can be called `name` or
          // `length`, which a function has already and does not let be
          // written.
          Object.defineProperty(attempt, name, {
            enumerable: true,
            configurable: true,
            writable: true,
            value: (...args: any[]) =>
              this.ask((origin) => action(this, origin)(...args)),
          });
        });
      return attempt as AttemptCall<ACTIONS, MUTATIONS>;
    }

    /**
     * Have a proposal presented for an author, who is told what becomes of it.
     */
    private ask(present: (origin: Origin<MUTATIONS>) => unknown): Promise<Attempt<MUTATIONS>> {
      return new Promise<Attempt<MUTATIONS>>((tell, fail) => {
        // An asynchronous action which throws does it in its own promise.
        Promise.resolve(untracked(() => present({ author: { tell, fail } }))).catch(fail);
      });
    }

    private toTaggedProposal(composer: Parameters<Compose<ACTIONS, MUTATIONS>>[0]): TaggedProposal {
      const proposals = (typeof composer === 'function'
        ? composer(this.toHandedActions())
        : composer
      )

      const taggedProposal: TaggedProposal = Object.assign(
        proposals.reduce(
          (mutations, proposal) => mutations.concat(proposal),
          []
        ),
        { stepId: this._stepId.get() }
      );
      return taggedProposal;
    }

    private toHandedActions(): ACTIONS {
      this.composable =
        this.composable || toComposable(this.originalActions, this.actionGuards);
      return this.composable as unknown as ACTIONS;
    }

    /**
     * What a reaction is given to propose with. It says which pass the reaction
     * is of: what it proposes after having waited is still of that step.
     */
    private toHandles(pass: Pass<MUTATIONS, CONTROL_STATES>): { actions: ACTIONS; compose: Compose<ACTIONS, MUTATIONS> } {
      const actions = {} as ACTIONS;
      Object.keys(this.wrapedActions).map((k) => {
          const key = k as keyof ACTIONS
          (actions[key] as any) = this.wrapedActions[k](this, { pass })
      })
      return {
        actions,
        compose: (composer) => {
          untracked(() => this.startStep(this.toTaggedProposal(composer), { pass }));
        },
      };
    }

  /**
   * Major guard #0
   * The step is locked while its proposal is presented. Only a step reaction
   * or the view presents a proposal, between two steps: a condition, a
   * mutator, a control state predicate, or whoever listens to the model
   * meanwhile, does not send an action. What they propose is discarded.
   *
   * The same while a restore or a reset puts its state in the model, and
   * while a step is taken back.
   */
  public refuseIfLocked(origin?: Origin<MUTATIONS>): boolean {
    const message = LOCKS.get(this.pass);
    if (message === undefined) {
      return false;
    }
    console.info(`[RAVIOLI] Tried to present a proposal while it is locked. ${message}`);
    this.discardProposal({ code: ReasonCode.stepLocked, message }, origin);
    return true;
  }

  public startStep(proposal: TaggedProposal, origin: Origin<MUTATIONS> = {}): void {
    if (this.refuseIfLocked(origin)) {
      return;
    }
    // The pass of the reaction which made the proposal, when a reaction did:
    // the one which gave it its actions, or the one which is running it.
    const pass = origin.pass || this.reacting;
    // A step the reactions start while their chain of steps runs is one more
    // in a row. Once it is over, after a timer for example, it is a new one.
    const depth = pass === undefined || pass.chain.isOver ? 0 : pass.depth + 1;

    // Major guard #2
    // When running step reactions, all the proposal emited from the reactions are buffered.
    // We don't start the step until all reaction are ran.
    // Once reactions are ran, we start the step with a composed proposal.
    //
    // What comes from elsewhere meanwhile waits behind it, for a step of its own.
    // A stale proposal does not wait: it goes on to the guard #1, which discards it.
    if (this.isBusy && !this.isStale(proposal, origin)) {
      if (pass !== undefined && this.isClosedBy(pass) && origin.author === undefined) {
        this.NAPproposalBuffer.push(proposal);
      } else {
        this.waitingProposals.push({ proposal, origin, depth });
      }
      return;
    }

    this.takeStep(proposal, origin, depth);
  }

  /**
   * A proposal is stale when the container moved since it was tagged. A
   * cancelable action also keeps the moment it was called at: the step id
   * alone can not tell a step which was taken and then taken back.
   */
  private isStale(proposal: TaggedProposal, origin: Origin<MUTATIONS>): boolean {
    return (
      proposal.stepId !== this._stepId.get() ||
      (origin.calledAt !== undefined && origin.calledAt !== this._moment)
    );
  }

  private takeStep(
    proposal: TaggedProposal,
    origin: Origin<MUTATIONS>,
    depth: number,
    from?: Pass<MUTATIONS, CONTROL_STATES>
  ): void {
    // A reaction which asks what becomes of what it proposes gets a step of
    // its own each time: a chain it keeps going that way is cut here.
    if (depth > MAX_NAP_CASCADE) {
      const reason = toRunawayReason();
      console.error(`[RAVIOLI] ${reason.message}`);
      this.discardProposal(reason, origin);
      return;
    }

    // Major guard #1
    // The proposal should be tagged with the current step ID
    // If not, that means that is an old payload and the presentation is not possible.

    const attemptedAt = this._stepId.get();

    if (this.isStale(proposal, origin)) {
      console.info(
        "[RAVIOLI] Tried to present a proposal with a different step id.",
        proposal
      );
      this.discardProposal({
        code: ReasonCode.staleProposal,
        // A cancelable action can be at the very step id it was called at,
        // in another story.
        message: proposal.stepId === attemptedAt
          ? `The proposal was tagged with the step ${attemptedAt}, and the container moved since: it is at the step ${attemptedAt} again, after a rollback, a reset or a step which was taken back.`
          : `The proposal was tagged with the step ${proposal.stepId} but the current step is ${attemptedAt}.`,
        meta: { proposalStepId: proposal.stepId },
      }, origin);
      return;
    }

    // A composed part of an action which is not allowed now is refused. Its
    // guard is asked before the lock, as when an action is called.
    const unauthorized = this.hasGuards
      ? findUnauthorized(
          proposal,
          this.originalActions,
          attemptedAt,
          this.controlStates.slice()
        )
      : undefined;

    const before = this.pass;
    const pass: Pass<MUTATIONS, CONTROL_STATES> = toPass(depth, from?.chain);
    // Locked while the proposal is presented.
    this.pass = PRESENTING;
    let delta: Arrival<MUTATIONS, CONTROL_STATES> | undefined;
    // An observer can throw at the end of the transaction. The step is taken
    // all the same, and its reactions run.
    try {
      // Put in this transaction all the needed updates
      // The view won't react until the transaction is finished.
      runInAction(() => {
        this.stepRecorder?.start();
        try {
          delta = this.accept(proposal, origin, pass, from, unauthorized);
        } finally {
          if (delta === undefined) {
            // No step: nothing to take back, and the container is as open
            // as it was. Not later: an observer which acts on a refusal, at
            // the end of the transaction, is not locked out.
            this.endRecord();
            this.pass = before;
          }
        }
      });
    } catch (error) {
      // Whoever asked what becomes of the step is told at its end, as for
      // any step: what an observer throws is not their outcome.
      if (delta === undefined || origin.author === undefined) {
        throw error;
      }
      console.error(`[RAVIOLI] ${toUnsettledReason(error).message}`);
    } finally {
      if (delta !== undefined) {
        // Run the static NAP
        this.react({ data: this.data, delta }, false, pass);
      }
    }
  }

  /**
   * Present the proposal to the model. When the model accepts some of it the
   * step is taken: the pass is the one of its reactions, and the container
   * stays closed until they are done.
   */
  private accept(
    proposal: TaggedProposal,
    origin: Origin<MUTATIONS>,
    pass: Pass<MUTATIONS, CONTROL_STATES>,
    from?: Pass<MUTATIONS, CONTROL_STATES>,
    unauthorized?: Map<unknown, Reason>
  ): Arrival<MUTATIONS, CONTROL_STATES> | undefined {
    const stepId = this._stepId.get();
    const previousControlStates = this.controlStates.slice();
    // What the comparison of this proposal ignores, for lastProposal.
    this.warnings = [];
    const { accepted: acceptedMutations, rejected, draft } = this.present(proposal, unauthorized);

    // The draft, compared by content with the model: nothing changed, no
    // step, and nothing is written. Otherwise only what differs is reported
    // in the model, in this action: the model stays the same object, and a
    // node which did not change keeps its reference.
    let hasChanged = false;
    // The control states the step arrives at, computed on the draft before it
    // is reported: a broken exclusion, or a predicate which throws, writes
    // nothing in the model, as an acceptor which throws.
    let arrivedAt: CONTROL_STATES[] | undefined;
    if (draft !== undefined) {
      const nodes = new Map<unknown, Snapshot>();
      const before = snapshot(this.data, nodes);
      hasChanged = !isSame(before, draft.root, this.comparison);
      // What the comparison ignores is said, and not written.
      tellIgnored(before, draft.root, this.comparison);
      if (hasChanged && acceptedMutations.length) {
        arrivedAt = getControlStates<CONTROL_STATES>({
          data: draft.root as MODEL,
          acceptedMutations,
          previousControlStates: this.controlStates.slice(),
          controlStatePredicates: this.factory.controlStatePredicates,
        });
        const violation = findViolation<CONTROL_STATES>(arrivedAt, this.factory.exclusions);
        if (violation !== undefined) {
          throw toViolation(
            violation,
            `at step ${stepId + 1}, after ${
              origin.action !== undefined
                ? `the action ${origin.action}`
                : "a proposal"
            } (mutations: ${acceptedMutations.map((m: any) => m.type).join(", ")})`
          );
        }
      }
      if (hasChanged) {
        report(this.data, draft, nodes, this.comparison);
      }
    }

    // Whatever the model decided, the attempt is reported.
    const attempt: Attempt<MUTATIONS> = !acceptedMutations.length
        ? { status: "rejected", stepId, attemptedAt: stepId, rejected }
        : hasChanged
        ? { status: "accepted", stepId, attemptedAt: stepId, accepted: acceptedMutations.slice(), rejected, settled: true }
        : toUnchangedAttempt(stepId, acceptedMutations.slice(), rejected);
    this._lastAttempt.set(attempt);

    // No mutations happened, or none changed the model: no step. Nothing
    // ticks, nothing reacts, nothing is computed again.
    if (attempt.status !== "accepted" || !hasChanged) {
      this.tellProposal(attempt.status === "accepted" ? "unchanged" : "rejected");
      origin.author?.tell(attempt);
      return undefined;
    }
    // What the acceptors wrote, and nothing of what is written later.
    const patches = this.stepRecorder === undefined ? NO_PATCHES : this.stepRecorder.read();
    // Model is updated, the new step is validated.
    this._stepId.set(this._stepId.get() + 1)
    this._moment++;
    // Reset the NAP proposal buffer
    this.NAPproposalBuffer.clear();
    this.NAPproposalBuffer.setStepId(this._stepId.get());

    // The control states of the step, computed on the draft and checked
    // against the exclusions before anything was written.
    this.currentControlStates.replace(arrivedAt!);
    // Once more: a control state predicate, or whoever listens to the
    // control states, may have sent an action meanwhile, which was refused
    // and said so. The step has the last word.
    this._lastAttempt.set(attempt);
    this.tellProposal("stepped", this.stepRecorder === undefined ? undefined : patches);
    pass.step = { attempt, previousControlStates };
    // A step the reactions started has no author: the one of the step
    // which started the chain waits for it too.
    pass.toTell = origin.author ? { author: origin.author, attempt } : from?.toTell;
    // The lock is lifted, and the container closed until the reactions of
    // the step are done: what an observer presents on what it sees waits.
    this.pass = pass;
    const delta = {
      acceptedMutations,
      proposal,
      controlStates: this.currentControlStates,
      previousControlStates,
    };
    return withPatches(delta, patches);
  }

  /**
   * What became of the last proposal the model examined. A box, so that
   * `observe` sees each one: several can be written in one action.
   */
  public readonly lastProposalBox: IObservableValue<ProposalOutcome | undefined> = observable.box(
    undefined,
    { deep: false }
  );
  public get lastProposal(): ProposalOutcome | undefined {
    return this.lastProposalBox.get();
  }
  private seq = 0;
  private warnings: ProposalWarning[] = [];

  /**
   * Write what became of the proposal, in the step's action: at once for a
   * refusal or no change, as the author is told; once the step is taken, its
   * control states computed, for a step.
   */
  private tellProposal(outcome: ProposalOutcome["outcome"], patches?: StepPatches): void {
    const told: ProposalOutcome = {
      outcome,
      seq: ++this.seq,
      stepId: this._stepId.get(),
      warnings: this.warnings,
    };
    if (patches !== undefined) {
      try {
        told.patches = patches.patches;
      } catch {
        // The model holds what MobX does not observe: no patches to tell.
      }
    }
    this.lastProposalBox.set(told);
  }

  /**
   * How this container tells whether a proposal changed the model.
   */
  private get comparison(): Comparison {
    if (this._comparison === undefined) {
      this._comparison = {
        ordered: new Set(this.options?.orderedPaths ?? []),
        tell: (ignored) => this.tellIgnored(ignored),
      };
    }
    return this._comparison;
  }
  private _comparison?: Comparison;
  /**
   * The paths of what the validators have no word for, already told.
   */
  private toldOutside = new Set<string>();

  /**
   * A proposal changed nothing but what the comparison ignores, and the model
   * was given it back; or the model holds a type the validators have no word
   * for, told once for each path. Said, unless the container was told not to.
   */
  private tellIgnored(ignored: Ignored): void {
    // Told on lastProposal whatever the option: it only quiets the console.
    this.warnings.push(ignored);
    if (this.options?.warnOnIgnoredChanges === false) {
      return;
    }
    const where = ignored.path === "" ? "the model" : ignored.path;
    if (ignored.kind === "outsideVocabulary") {
      if (this.toldOutside.has(ignored.path)) {
        return;
      }
      this.toldOutside.add(ignored.path);
      console.warn(
        ignored.type === "RegExp"
          ? `[RAVIOLI] ${where} holds a native RegExp, which the validators (TLA+, Z3) have no word for: it is compared as its typed value. Keep { kind: "regex", source, flags } in the model instead: toRegexValue, and fromRegexValue to have the RegExp back.`
          : `[RAVIOLI] ${where} holds a native Error, which the validators (TLA+, Z3) have no word for: it is compared as its typed value. Keep { kind: "error", name, message, code } in the model instead: toErrorValue, and fromErrorValue to have the Error back.`
      );
      return;
    }
    if (ignored.kind === "opaque") {
      if (this.toldOutside.has(ignored.path)) {
        return;
      }
      this.toldOutside.add(ignored.path);
      console.warn(
        `[RAVIOLI] ${where} holds an instance of a class MobX does not observe: it can not be copied as it is (a private field), so the step shares it and compares it by reference. What is written in it changes the model at once, with no step and no reaction: make it observable, or keep its data in the model instead.`
      );
      return;
    }
    console.warn(
      ignored.kind === "zeroSign"
        ? `[RAVIOLI] The zero at ${where} changed sign: the change was ignored, it keeps the sign it had.`
        : `[RAVIOLI] The ${ignored.kind === "keyOrder" ? "keys" : "members"} of ${where} were put in another order: the reorder was ignored, it keeps the order it had.`
    );
  }

  /**
   * Jump to another step without rebuilding the container.
   *
   * The model data is reconciled in place: the representation keeps its
   * reference and all the observers stay attached. The delta of the targeted
   * step is reinjected, then the step reactions replay against it, so a reaction
   * which reads the arrival behaves as it did on the container which walked the
   * path.
   *
   * It does not present a proposal: no acceptor runs, no condition is checked.
   * The given data is taken as it is.
   */
  public restore(step: Step<MODEL, MUTATIONS, CONTROL_STATES>): void {
    // Major guard
    // A restore while the reactions are running would move the model under them
    // and let the abandoned timeline leak in the new one.
    // So would one while the proposals which waited are given their turn.
    if (this.isBusy) {
      console.warn(
        "[RAVIOLI] Tried to rollback while the container is busy with a step."
      );
      return;
    }

    const stepId = getRollbackStepId(step);

    this.jump(() => {
      reconcile(this.data as unknown as object, step.data);
      this._stepId.set(stepId);
      this._moment++;
      this.currentControlStates.replace(step.delta.controlStates);
      // The buffer and the last attempt belong to the abandoned timeline.
      this.NAPproposalBuffer.clear();
      this.NAPproposalBuffer.setStepId(stepId);
      this._lastAttempt.set(undefined);
    }, () => {
      // Replay the arrival at this step.
      const delta = {
        acceptedMutations: step.delta.acceptedMutations,
        proposal: step.delta.proposal,
        controlStates: this.currentControlStates,
        previousControlStates: step.delta.previousControlStates,
      };
      return withPatches(delta, step.delta);
    }, false);
  }

  /**
   * Put the container back to its creation step.
   *
   * The creation step is the only one which can be rebuilt from the data alone:
   * it has no past, so its control states are computed the way the constructor
   * does. The author gives the state back, the instance does not keep a copy.
   */
  public reset(data: MODEL): void {
    // Major guard
    // Same as a restore: not while the container is busy.
    if (this.isBusy) {
      console.warn(
        "[RAVIOLI] Tried to reset while the container is busy with a step."
      );
      return;
    }

    const stepId = this.options?.initialStepId ?? 0;

    this.jump(() => {
      reconcile(this.data as unknown as object, data);
      this._stepId.set(stepId);
      this._moment++;
      // No past: the control states are the ones of a brand new container.
      this.currentControlStates.replace(
        getControlStates<CONTROL_STATES>({
          data: this.data,
          acceptedMutations: [],
          previousControlStates: [],
          controlStatePredicates: this.factory.controlStatePredicates,
        })
      );
      this.NAPproposalBuffer.clear();
      this.NAPproposalBuffer.setStepId(stepId);
      this._lastAttempt.set(undefined);
    // Replay the creation.
    }, () => this.toCreationDelta(), true);
  }

  /**
   * A restore or a reset: the model is put on another state, then the
   * reactions replay the arrival. The container is locked while the state is
   * put in the model, as it is while a proposal is presented: what whoever
   * listens to the model sends meanwhile is discarded. The reactions which
   * replay the arrival are not locked: they propose as they do.
   */
  private jump(
    land: () => void,
    toDelta: () => Arrival<MUTATIONS, CONTROL_STATES>,
    isInit: boolean
  ): void {
    const pass = toPass(0);
    this.pass = LANDING;
    let hasLanded = false;
    try {
      // Put in this transaction all the needed updates
      // The view won't react until the transaction is finished.
      runInAction(() => {
        try {
          land();
          hasLanded = true;
        } finally {
          // The lock is lifted before the transaction ends: an observer
          // which acts at its end waits for the reactions which replay the
          // arrival. When the model did not take the state, it finds the
          // container as open as it was.
          this.pass = hasLanded ? pass : undefined;
        }
      });
    } finally {
      if (hasLanded) {
        this.react({ data: this.data, delta: toDelta() }, isInit, pass);
      }
    }
  }

  /**
   * The delta of the creation step: nothing was proposed, nothing came before.
   */
  private toCreationDelta(): Arrival<MUTATIONS, CONTROL_STATES> {
    const delta = {
      acceptedMutations: [],
      proposal: [],
      controlStates: this.currentControlStates,
      previousControlStates: [],
    };
    return withPatches(delta, NO_PATCHES);
  }

  /**
   * Says whether this pass is the one which keeps the container closed.
   */
  private isClosedBy(pass: ReactionPass): boolean {
    return this.pass === pass;
  }

  private async react(
    args: { data: MODEL; delta: Arrival<MUTATIONS, CONTROL_STATES> },
    isInit: boolean,
    pass: Pass<MUTATIONS, CONTROL_STATES> = toPass(0)
  ) {
    // Nobody awaits this pass and nobody can catch it: a throw which escaped
    // here used to leave the container closed, and the instance then refused
    // every later step, restore and reset for good.
    //
    // Kept inline on purpose. Delegating to an awaited method would push the
    // recovery to the next microtask, and a caller acting synchronously right
    // after the throw would still find the instance closed.
    //
    // The pass of the creation is the only one which runs while the container
    // is open: what its reactions propose is presented at once.
    const isOpen = !this.isClosedBy(pass);
    let handles: { actions: ACTIONS; compose: Compose<ACTIONS, MUTATIONS> } | undefined;
    // What takes the step back should the running reaction fail: nothing,
    // unless that reaction is awaited.
    let recorder: IStepRecorder | undefined;
    try {
      // The reactions as they are when the pass starts. Another pass can
      // dispose of a one shot reaction while this one waits: counting in the
      // list itself would then skip the reaction which follows it.
      const reactions = this.stepReactions.slice();
      for (let i = 0; i < reactions.length; i++) {
        const reaction = reactions[i];
        const { runOnInit = true, when: predicate, do: effect, once, debugName } = reaction;
        // awaitAsync is the name awaited had before 1.8. When both are given,
        // awaited is the one which counts.
        const awaited = reaction.awaited ?? reaction.awaitAsync;
        // A one shot reaction another pass disposed of meanwhile has had its run.
        if ((isInit && !runOnInit) || this.stepReactions.indexOf(reaction) === -1) {
          continue
        }
        // Filter nap which have already ran on the instance
        if (!predicate || predicate(args)) {
          // Run the reaction
          if (debugName) {
            console.info("[SAM] reaction:", debugName);
          }
          handles = handles || this.toHandles(pass);
          recorder = awaited ? this.stepRecorder : undefined;
          this.reacting = pass;
          const result = effect({ ...args, actions: handles.actions, representation: this.representation, compose: handles.compose });
          this.reacting = undefined;
          // Await the effect if it is awaited, to ensure sequential execution
          if (awaited && isThenable(result)) {
            await result;
          }
          recorder = undefined;
          // If it is a one shot reaction, dispose
          if (once) {
            // With the place it had, should the step be taken back.
            const at = this.stepReactions.indexOf(reaction);
            if (this.disposeReaction(effect)) {
              pass.disposed.push([at, reaction]);
            }
          }

        }
      }

      if (this.isClosedBy(pass) && this.NAPproposalBuffer.length) {
        this.handOver(pass);
      }
    } catch (error) {
      this.reacting = undefined;
      this.quietly(() => this.failPass(pass, toUnsettledReason(error), recorder));
    } finally {
      this.quietly(() => this.endPass(pass, isOpen));
    }
  }

  /**
   * A reaction proposed something: the step goes on with it, ahead of
   * whatever waits (SAM's order).
   */
  private handOver(pass: Pass<MUTATIONS, CONTROL_STATES>): void {
    // Nothing says the next pass will propose less, so count the chain and
    // cut it before it eats the stack.
    if (pass.depth >= MAX_NAP_CASCADE) {
      this.stopCascade(pass);
      return;
    }
    // The step stands for good: the next one has a record of its own.
    this.endRecord();
    this.takeStep(this.NAPproposalBuffer.getTaggedProposal(), {}, pass.depth + 1, pass);
  }

  /**
   * A reaction threw. When it was awaited, what the step was waiting for did
   * not happen: the step is taken back. Otherwise the step stands, and only
   * its consequences did not happen.
   */
  private failPass(
    pass: Pass<MUTATIONS, CONTROL_STATES>,
    reason: Reason,
    recorder: IStepRecorder | undefined
  ): void {
    if (recorder !== undefined && pass.step !== undefined) {
      this.undoStep(pass, pass.step, recorder, reason);
    } else {
      this.reportUnsettled(pass, reason);
    }
  }

  /**
   * The reactions of a pass are done, or one of them threw.
   */
  private endPass(pass: Pass<MUTATIONS, CONTROL_STATES>, isOpen: boolean): void {
    if (this.isClosedBy(pass)) {
      // Unless the step goes on: the pass of its next link ends the chain.
      this.endChain(pass);
    } else if (isOpen) {
      // What its reactions propose from now on is not of the creation.
      pass.chain.isOver = true;
      if (this.pass === undefined) {
        this.refresh(pass);
      }
    }
  }

  /**
   * Nobody awaits a pass. What throws once its reactions are done, an
   * observer for example, is said on the console and goes no further.
   */
  private quietly(work: () => void): void {
    try {
      work();
    } catch (error) {
      console.error(`[RAVIOLI] ${toUnsettledReason(error).message}`);
    }
  }

  /**
   * An awaited reaction failed: what the step was waiting for, a write for
   * example, did not happen. The step is taken back rather than leaving the
   * model ahead of it. What its reactions did before is done.
   *
   * All or nothing: when the model can not be taken back whole, the step
   * stands whole, and that is what is reported.
   */
  private undoStep(
    pass: Pass<MUTATIONS, CONTROL_STATES>,
    { attempt, previousControlStates }: RunningStep<MUTATIONS, CONTROL_STATES>,
    recorder: IStepRecorder,
    reason: Reason
  ): void {
    const stepId = attempt.stepId;
    const undone: AcceptedAttempt<MUTATIONS> = { ...attempt, settled: false, reason, undone: true };
    // What waited behind the step was meant for a state which is gone. What
    // arrives once the model is back is not.
    let refused: IProposalQueue<MUTATIONS> | undefined;
    let failure: unknown;
    console.error(`[RAVIOLI] ${reason.message}`);

    // Locked while the model comes back, as while it is put on another
    // state: what whoever listens to it sends meanwhile is discarded.
    const before = this.pass;
    this.pass = TAKING_BACK;
    const last = this._lastAttempt.get();

    // One transaction: the observers see it all come back at once. What one
    // of them throws once it is told is said on the console, and the author
    // is told all the same.
    this.quietly(() => runInAction(() => {
      try {
        // The control states first, and not computed again: one which
        // depends on the past could not be. Should whoever is asked refuse
        // them, nothing of the model has moved yet.
        const states = this.currentControlStates.slice();
        try {
          this.quietly(() => this.currentControlStates.replace(previousControlStates));
          if (!isSameList(this.currentControlStates, previousControlStates)) {
            throw new Error("the control states were kept from coming back");
          }
          recorder.undo();
        } catch (error) {
          failure = error;
          // All or nothing: the step stands, with the control states it has.
          this.quietly(() => this.currentControlStates.replace(states));
          // And with the last attempt it had: what was sent meanwhile was
          // refused, and said so.
          this._lastAttempt.set(last);
          return;
        }
        // A one shot reaction which ran in it has not had its run.
        pass.disposed.reverse().forEach(([index, reaction]) => {
          this.stepReactions.splice(index, 0, reaction);
        });
        refused = this.waitingProposals;
        this.waitingProposals = createProposalQueue<MUTATIONS>();
        this._stepId.set(stepId);
        this._lastAttempt.set(undone);
      } finally {
        // Lifted before the transaction ends: an observer which acts at its
        // end finds the model back, and waits for the step to be over.
        this.pass = before;
      }
    }));

    if (refused === undefined) {
      this.reportUnsettled(pass, {
        code: ReasonCode.stepNotUndone,
        message: `An awaited reaction failed and the step ${stepId + 1} could not be taken back: ${toUnsettledReason(failure).message}.`,
        meta: { reason, error: failure },
      });
      return;
    }

    // The step first, then what waited behind it. A step whose reactions
    // started this one stands: only its consequences did not happen.
    if (pass.toTell !== undefined) {
      const { author } = pass.toTell;
      author.tell(pass.toTell.attempt === attempt ? undone : { ...pass.toTell.attempt, settled: false, reason });
    }

    for (let waiting = refused.shift(); waiting !== undefined; waiting = refused.shift()) {
      const { origin } = waiting;
      this.quietly(() => this.discardProposal({
        code: ReasonCode.precedingStepUndone,
        message: `The step ${stepId + 1} was undone: what waited behind it was not presented.`,
        meta: { stepId: stepId + 1, reason },
      }, origin));
    }
  }

  /**
   * The step is over, and the steps its reactions started with it. The
   * container opens again, first for the proposals which waited.
   */
  private endChain(pass: Pass<MUTATIONS, CONTROL_STATES>): void {
    this.pass = undefined;
    pass.chain.isOver = true;
    try {
      this.endRecord();
      this.refresh(pass);
    } finally {
      // Whatever an observer of the representation threw.
      if (pass.toTell !== undefined) {
        pass.toTell.author.tell(pass.toTell.attempt);
      }
      this.takeTurns();
    }
  }

  /**
   * Nothing of the step is taken back from here.
   */
  private endRecord(): void {
    this.stepRecorder?.stop();
  }

  /**
   * A custom representation follows the model once the step is over, the
   * steps its reactions started included: it never shows a step which may
   * still be taken back.
   */
  private refresh(pass: Pass<MUTATIONS, CONTROL_STATES>): void {
    // Refresh the represenation
    if (this.factory.transformer) {
      try {
        derivate(this.representation, this.factory.transformer({data: this.data, controlStates: this.currentControlStates}));
      } catch (error) {
        this.reportUnsettled(pass, toUnsettledReason(error));
      }
    }
  }

  /**
   * Give their turn to the proposals which waited, each in a step of its own,
   * in the order they arrived (weak fairness).
   *
   * A loop rather than a recursion: thousands of proposals can wait behind a
   * long step, and every step which ends at once comes back here.
   */
  private takeTurns(): void {
    if (this.isTakingTurns) {
      return;
    }
    this.isTakingTurns = true;
    try {
      let waiting: WaitingProposal<MUTATIONS> | undefined;
      while (this.pass === undefined && (waiting = this.waitingProposals.shift()) !== undefined) {
        this.takeTurn(waiting);
      }
    } finally {
      this.isTakingTurns = false;
    }
  }

  private takeTurn({ proposal, origin, depth }: WaitingProposal<MUTATIONS>): void {
    try {
      // Allowed when it was called is not allowed now.
      if (origin.isAllowed !== undefined && !origin.isAllowed()) {
        return;
      }
      // Waiting is the container's doing, it does not make a proposal stale.
      // Unless its action is cancelable: that one claims the moment it was
      // called at.
      if (origin.calledAt === undefined) {
        proposal.stepId = this._stepId.get();
      }
      this.takeStep(proposal, origin, depth);
    } catch (error) {
      // Whoever called the action is long gone.
      if (origin.author !== undefined) {
        origin.author.fail(error);
      } else {
        console.error(`[RAVIOLI] ${toUnsettledReason(error).message}`);
      }
    }
  }

  /**
   * The reactions kept proposing. Drop what they were about to present and say
   * so, rather than recursing until the stack gives up.
   */
  private stopCascade(pass: Pass<MUTATIONS, CONTROL_STATES>): void {
    this.NAPproposalBuffer.clear();
    this.NAPproposalBuffer.setStepId(this._stepId.get());
    this.reportUnsettled(pass, toRunawayReason());
  }

  private present(
    proposal: Proposal<MUTATIONS>,
    unauthorized?: Map<unknown, Reason>
  ):{ accepted: MUTATIONS[]; rejected: Rejection<MUTATIONS>[]; draft?: Draft } {
    const accepted: MUTATIONS[] = [];
    const rejected: Rejection<MUTATIONS>[] = [];
    // The draft the acceptors write in, made before the first mutator: a
    // proposal refused whole copies nothing. MobX does not see it.
    let draft: Draft | undefined;

    for (const mutation of proposal) {
      const refusal = unauthorized?.get(mutation);
      if (refusal !== undefined) {
        rejected.push({ mutation, reason: refusal });
        continue;
      }
      const { type, payload } = mutation;
      const acceptor: Acceptor<any, any> | undefined = this.factory.acceptors[type];

      // Acceptor exists
      if (acceptor === undefined) {
        rejected.push({
          mutation,
          reason: {
            code: ReasonCode.unknownAcceptor,
            message: `No acceptor is bound to "${type}".`,
          },
        });
        continue;
      }

      // Acceptor condition, on what the mutators before it wrote: the model
      // until a mutator ran, the draft since, with the payload in the same
      // terms (a node of the model is its copy in the draft). It answers the
      // same either way.
      const reason =
        acceptor.condition === undefined
          ? undefined
          : toReason(
              draft === undefined
                ? acceptor.condition(this.data, payload)
                : acceptor.condition(draft.root as MODEL, inDraft(draft, payload))
            );

      if (reason !== undefined) {
        rejected.push({ mutation, reason });
        continue;
      }

      // Do the mutation, in the draft
      draft = draft ?? toDraft(this.data);
      acceptor.mutator(draft.root, inDraft(draft, payload));
      accepted.push(mutation);
    }

    return { accepted, rejected, draft };
  }
}

/**
 * A pass of the step reactions, with what is needed to end it.
 */
type Pass<MUTATIONS, CONTROL_STATES> = ReactionPass & {
  /**
   * The step it reacts to. None for the pass of the creation, of a restore
   * or of a reset.
   */
  step?: RunningStep<MUTATIONS, CONTROL_STATES>;
  /**
   * Who asked what becomes of the step the chain started with, and what they
   * are told when the chain is over.
   */
  toTell?: { author: Author<MUTATIONS>; attempt: AcceptedAttempt<MUTATIONS> };
  /**
   * The one shot reactions it disposed of, with the place each one had.
   */
  disposed: Array<[number, StepReaction<any, any, any, any, any>]>;
};

/**
 * What the container holds for a pass while a proposal is presented: no step
 * is taken yet, and none can be asked for.
 */
const PRESENTING: Pass<any, any> = toPass(0);

/**
 * What it holds while a restore or a reset puts its state in the model: the
 * same lock, for another reason.
 */
const LANDING: Pass<any, any> = toPass(0);

/**
 * What it holds while a step is taken back.
 */
const TAKING_BACK: Pass<any, any> = toPass(0);

/**
 * Why the container is locked, by what it holds.
 */
const LOCKS = new Map<Pass<any, any> | undefined, string>([
  [PRESENTING, "A proposal is already being presented."],
  [LANDING, "The container is being rolled back or reset."],
  [TAKING_BACK, "A step is being taken back."],
]);

/**
 * A pass which reacts to no step yet. It is of the chain of steps it is
 * given, or starts one.
 */
function toPass(depth: number, chain = { isOver: false }) {
  return { depth, chain, disposed: [] };
}

/**
 * A step whose reactions are running, with what is needed to take it back.
 */
type RunningStep<MUTATIONS, CONTROL_STATES> = {
  attempt: AcceptedAttempt<MUTATIONS>;
  previousControlStates: CONTROL_STATES[];
};

type AcceptedAttempt<MUTATIONS> = Extract<Attempt<MUTATIONS>, { status: "accepted" }>;

/**
 * What the step reactions are told of the step they react to.
 */
type Arrival<MUTATIONS, CONTROL_STATES> = {
  acceptedMutations: MUTATIONS[];
  proposal: TaggedProposal;
  controlStates: IObservableArray<CONTROL_STATES>;
  previousControlStates: CONTROL_STATES[];
  patches: Patch[];
  inversePatches: Patch[];
};

/**
 * What a step tells of its patches when nothing recorded it.
 */
const NO_PATCHES: StepPatches = { patches: [], inversePatches: [] };

/**
 * The patches are on the delta without being listed in it. Whoever goes
 * through a delta, to copy it or to write it down as a 1.7 program does, does
 * not read them. They are written when they are read by name, not for every
 * step. A program which writes its own there, for the reaction which follows,
 * finds what it wrote.
 */
function withPatches<DELTA extends object>(delta: DELTA, source: object) {
  // A step built by hand, to restore, has none.
  const patches: Partial<StepPatches> = source;
  const define = (name: "patches" | "inversePatches") =>
    Object.defineProperty(delta, name, {
      configurable: true,
      get: () => patches[name] || [],
      set: (value) => {
        Object.defineProperty(delta, name, { value, writable: true, enumerable: true, configurable: true });
      },
    });
  define("patches");
  define("inversePatches");
  return delta as DELTA & StepPatches;
}

/**
 * What a JSON pointer names in the model, or undefined. `~1` is `/`, `~0`
 * is `~`.
 */
function atPointer(root: unknown, path: string): unknown {
  if (path === "") return root;
  if (!path.startsWith("/")) return undefined;
  return path
    .slice(1)
    .split("/")
    .map((key) => key.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((node: any, key) => {
      if (node === null || typeof node !== "object") return undefined;
      if (node instanceof Map || isObservableMap(node)) return node.get(key);
      return node[key];
    }, root);
}

/**
 * What an attempt says of a proposal the model accepted, and which changed
 * nothing: no step was taken. Accepted, as the guards passed: the attempt of
 * 1.8.0, and `lastProposal` says unchanged. The step id is the one it was
 * made against, still the current one. Its author is told at once, as for a
 * refusal: no reaction will run.
 */
function toUnchangedAttempt<MUTATIONS>(
  stepId: number,
  accepted: MUTATIONS[],
  rejected: Rejection<MUTATIONS>[]
): Attempt<MUTATIONS> {
  return { status: "accepted", stepId, attemptedAt: stepId, accepted, rejected, settled: true };
}

/**
 * A proposal is tagged with the step it was presented against: the step it
 * produced is the next one.
 */
function getRollbackStepId(step: Step<any, any, any>): number {
  if (step.delta.proposal.stepId === undefined) {
    throw new Error(
      "[RAVIOLI] Can't place this step in time: its proposal has no step id. The creation step is not rolled back to, it is reset to."
    );
  }
  return step.delta.proposal.stepId + 1;
}

/**
 * How many steps in a row the reactions may start before the instance calls it
 * a runaway. A settling chain is a handful of steps, never dozens.
 */
const MAX_NAP_CASCADE = 50;

function toRunawayReason(): Reason {
  return {
    code: ReasonCode.reactionsDidNotSettle,
    message: `The step reactions did not settle after ${MAX_NAP_CASCADE} steps.`,
    meta: { steps: MAX_NAP_CASCADE },
  };
}

/**
 * A promise, or what is awaited as one: what a query builder hands back, a
 * promise made in another realm.
 */
function isThenable(value: unknown): value is PromiseLike<unknown> {
  const held = Object(value);
  return held === value && typeof held.then === "function";
}

function isSameList<T>(one: T[], other: T[]): boolean {
  return one.length === other.length && one.every((item, at) => item === other[at]);
}

function toUnsettledReason(error: unknown): Reason {
  return {
    code: ReasonCode.reactionThrew,
    message: error instanceof Error ? error.message : String(error),
    meta: { error },
  };
}
