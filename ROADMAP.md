# Roadmap

Ideas accepted in principle, not scheduled yet. Each one says why it exists and what it must keep
true: a step is one atomic transition of the model (SAM's temporal logic, a TLA+ `Next`), and
nothing interleaves with it inside a container.

## The frame of 2.0 (Daniel, 2026-12-30)

« La 2.0, c'est la refonte de Ravioli pour tout ce qui est observabilité par les patchs. […] Je veux que la 2.0 ne
contienne uniquement ce dont Jared a absolument besoin. » And: « on arrête de rajouter des trucs s'il n'y en a pas
absolument besoin pour Jared. »

- **2.0** is the observation by patches (one numbered batch per step, `subscribe`, `getHydration`, the batches
  read-only in the types) on Crafter's core, with the SAM cycle, and what Jared needs. Jared needs, read in its code on
  2026-12-30:
  - its checker (engine 2): the typed model, acceptors, control states, step reactions, `restore` and `reset`;
  - its live view: the batches of the model, filtered per subscriber by its selection and rights.
  Views are in `dev` and stay there; Jared's live view does not need them.
- **Nothing more is added to the code for 2.0** unless Jared absolutely needs it. Nothing is taken out of `dev`.
- **2.0 is in beta (Daniel, 2026-12-30: « Ok, on peut rentrer en beta sur la 2.0. Ouvre la branche release. »).** The
  branch is `release-2.0`, cut from `dev` at `8cc094e`, first version `2.0.0-beta.1`. It is not `release/2.0`
  because the branch `release` of the 1.x exists and git cannot hold both names. **Its rule: fixes only, no addition;
  every fix made on `release-2.0` is also brought into `dev`.** Nothing is published on npm; the packages stay
  `private: true`.
- **2.0.0 is final (2026-12-31)**, on Jared's RC signal and Daniel's rule of 2026-12-30 (« Quand la release passera
  en RC, signale le a la session Ravioli et elle passera en version finale »). Jared's RC runs on 2.0.0-beta.1 with no
  bug found, so 2.0.0 is the beta's code: only versions and notes change (`RELEASE-NOTES-2.0.0.md`). Still nothing
  on npm and `master` untouched: publishing and merging into `master` are Daniel's call.
- **2.0.1 is the npm release (Daniel, 2026-12-31: « la 2.0, ça, on peut lancer la publication »)**: the code of 2.0.0,
  with the package fields npm needs (`RELEASE-NOTES-2.0.1.md`). Published in this order: `@warfog/crafter`,
  `@warfog/projections`, `@warfog/ravioli-next`, `@warfog/eslint-plugin-ravioli`. `@warfog/ravioli` (1.x), its
  branch `release` and `master` are not touched.
- **After 2.0**:
  - the history and time travel: in the code, off by default, marked experimental, outside what 2.0 promises;
  - sync between machines: K2 (`present`) is dropped for 2.0;
  - plugins, the link package.
  The sections below on those subjects describe work for after 2.0.

## 2.0.0-alpha.2

**Status** (2026-12-22): a contract, on `feature/alpha2` (from `dev` at `b7332de`, which holds 2.0.0-alpha.1); the
tests come first, then the code. Four points and nothing else; the rules, their tests and the cost guard are in
`packages/ravioli-next/spec/RAVIOLI-NEXT.md` ("2.0.0-alpha.2", rules A2-F, A2-B, A2-P, A2-D) and in
`packages/crafter/spec/API.md` (choice 73, rules A2-B1 to A2-B10).

1. **A read facade.** `instance.container` offers reads and observers only; every write of the model goes through
   Ravioli (an action, `restore`, `reset`). A breaking change, approved by Daniel: `transaction`, `hold`, `held`,
   `applyBatch` and `reconcile` leave the type and throw `CONTAINER_READ_ONLY`. A mirror is a Crafter container
   made from `getHydration()` and fed by `subscribe`. The migration table is in `RAVIOLI-NEXT.md`.
2. **The step and its epoch, in batches and in the hydration.** `{ id, epoch?, origin, patches, inverse? }` and
   `{ batch, epoch?, state }`; an absent epoch is 0, so a batch and a snapshot of the alpha.1 are read as they
   are; `applyBatch` judges the pair. Nothing of this lot changes the epoch of a container: no fork.
3. **Identified proposals.** A proposal is plain data that goes through JSON unchanged (a fault is refused with
   `NOT_SERIALISABLE`), and its record carries `proposalId: { origin, n }`: the origin of the instance and a counter,
   with no clock and no randomness. The model and Crafter do not know what an action is.
4. **A documented rule.** Acceptors are deterministic (no clock, no random number, no call outside); what varies
   travels in the payload; side effects live in step reactions.

**Cost guard**: no regression against 2.0.0-alpha.1 (Crafter: `bench/judge/judge.sh`, parent against lot; Ravioli:
`packages/ravioli-next/bench/gate.js`), and every row of the MobX record at or under 2× stays there.

**A separate track, not in this lot: going back in time, the history, the fork, the link layer.** Their contracts
are on the branch `feature/crafter-epoques` (`635f4e9`: `API.md` choices 71 and 72, `RAVIOLI-NEXT.md` "History"),
awaiting their own acceptance: the option `history`, `rewindTo`, a fork and its batch, prediction and provisional
steps, the stamp of a step in the state, the link package.

**Verdict on dropping "version"** (2026-12-22; the study: `~/dev/_perf-ravioli/STEP-WITHOUT-VERSION-FABLE.md` and
`~/dev/_perf-ravioli/STEP-WITHOUT-VERSION-CONTRADICTOR-OPUS.md`). **The public API keeps one number: the step,
with its epoch.** No public "version" counter is added. A model with no version at all was studied and does not
hold as it stands: detecting a lost cycle on the mirror of a node that predicts, the signal of a `custom` object,
a rewind across a fork, the ids at a restart, and a confirmation by the equality of patches each break it.
Detecting a loss stays a matter of transport, or of a sequence number internal to it: never a public version.

## 2.0.0-alpha.1

**Status** (Daniel, 2026-12-21): a corrective alpha on `dev` (local tag `2.0.0-alpha.1`, `2.0.0-alpha.0` kept on
`a4c72a9`). Both packages read `2.0.0-alpha.1`. What changed (no per-step allocation in the end-of-transaction
cleanup) and what is moved after the alpha (set member close to 2× MobX; a walker fixed cost of about 19–29 µs per
step on case C "one leaf" with 100 readers, cause not attributed) are in `RELEASE-NOTES-2.0.0-alpha.1.md`.

## 2.0.0-alpha.0

**Status** (Daniel, 2026-12-21): the alpha of 2.0 is code-complete on `feature/crafter-coeur` (`da74aee`).
`packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.0`, both still private, with their folders and names
unchanged (no swap of `ravioli-next` into `ravioli` for the alpha). Nothing is published, tagged or pushed. What it
holds, what changes for 1.9 users, the known limits and the "After the alpha" list with its figures are in
`RELEASE-NOTES-2.0.0-alpha.0.md`. Speed blocks nothing for the alpha; the one blocking memory condition (AM1) is met.

## 1.9.0 — beta, before the stable release

**Status** (decided by Daniel on 2026-12-14): 1.9.0 is not published. The content below ships as
the pre-release **1.9.0-beta.0** (local tag `v1.9.0-beta.0`, nothing on npm, nothing pushed). The
commit first tagged `v1.9.0` is now tagged `v1.9.0-abandon-perf`. The beta becomes 1.9.0 when the
conditions below are met.

**Condition 1: the cost of a step.** A step costs about 0.5 s on a model of 50 000 nodes (470 to
930 ms measured on 1.10.0-alpha.2), where 1.8.0 took 13 µs for one field and a few ms at most.
Retrospecification takes a great many steps: at this cost it can not run. The stable release needs
a cost of a step which retrospecification can bear.

- **Target.** The cost of a step follows what the step touches, not the size of the model: under
  1 ms for a step which writes one field on 50 000 nodes, and no more than 1.2 times 1.8.0 on a
  real exploration. The rules of 1.9.0 stay as they are (a step in two phases for the observers,
  no step for a proposal without effect, a broken exclusion writes nothing).
- **First, where the time goes.** A profile of one step (`node --cpu-prof`), 1.8.0 against the
  beta, split between the draft (`toDraft`), the snapshot, the comparison (`isSame`), the report
  and MobX. What is known: about 11 µs a node, the model read whole, twice.
- **Ways to study, one spike each.**
  - A lazy draft: a proxy which copies a node when it is first written (as Immer does); the
    comparison and the report read the copied nodes only.
  - A comparison of the touched paths only, from the step recorder, which then runs on every
    container (the way already noted under "Cost, measured" below).
  - A transaction with an undo journal: the step writes in the model, in one MobX action (MobX
    holds its reactions until the outermost action ends), keeps the inverse patches, and takes
    everything back when anything throws. Close to the cost of 1.8.0; the local branch
    `spike/ravioli-observateurs` is to be read again first.
- **Measure.** The 939 tests, `yarn test` and `yarn test:production`, as the gate; `yarn measure`
  on 50 000 nodes, with fewer steps; and a real retrospecification scenario: the full exploration
  of m30 and kanban by spec-validate (108 s with Ravioli 1.7).
- **Review.** An adversarial review on Opus of the three spikes, against what they could break
  (atomicity, patches, `lastProposal`, exclusions), before one is chosen.
- **Effort, rough.** Half a day of profiling, about a day a spike, half a day of review, 2 to 4
  days to bring the chosen way in: 5 to 8 days.

**Condition 2: the last hole in atomicity.** An instance of a class MobX does not observe is
shared by the draft and the model, never copied: what is written in it changes the model at once,
during the draft, with no step and no reaction, and is not taken back when the step fails.
**Decided by Daniel on 2026-12-14:** in the 1.9.0 beta, a strong warning at the moment it happens,
naming the path and what to do instead (make the class observable, or keep its data in the model);
a refusal before the stable release.

**Postponed: a wildcard in `orderedPaths`** (`/rooms/*/queue`). Not in 1.9.0; to be taken up when
the paths are generated from the spec by the language profile (TS-SV-17).

## 1.9.0 (prepared as the 1.10.0 alphas)

**Version** (decided by Daniel on 2026-12-14): the whole 1.10.0-alpha series of `dev`, with
`addExclusion` checked on the draft (a broken exclusion writes nothing), ships as **1.9.0**,
without the statechart container. The alpha numbers below stay as they were: they name what Jared
vendored. A first 1.9.0 with `addExclusion` alone on 1.8.0 was prepared, never published nor
pushed, and abandoned (it did not take back the writes of a step which broke an exclusion); its
local tag is `v1.9.0-abandon-excludes-seul`.

**Earlier** (decided by Daniel on 2026-12-09): "1.10 alpha rather than 2.0". The branch
`feature/pas-de-step-sans-changement` is at `1.10.0-alpha.3` in `package.json` (alpha.2 and
alpha.3: the fixes of the two passes of the adversarial review of 2026-12-09,
`_nuit-alpha/m30/REVUE-RAVIOLI-1.10.md`), used by Jared
without npm publication; the usual git flow: it is merged into `dev` with `--no-ff`, without
force, after Daniel's agreement. No npm publication without Daniel's agreement. The last version
published is 1.8.0. The doc comments say "Since 1.9.0" (they said "Since 1.10.0" in the alphas):
the repository names the release a change ships in ("Renamed … in 1.8"), not a pre-release.

The logic of these decisions (Daniel, 2026-12-09): the spec decides, in the words of the
validators (TLA+, Z3); a language profile is an adapter (types, coding rules, comparison at run
time); Ravioli never aligns on the weakest.

**Decided by Daniel** (2026-12-08 and 2026-12-09):

- No step for a proposal which changes nothing: refused, accepted with a change (a step), accepted
  without effect (no step).
- The step in two phases (a quick fix): the acceptors write in a draft, a plain copy of the model
  MobX does not see; then only what differs is reported in the model, in one `runInAction`.
- A field which holds `undefined` is a key which is absent.
- The order of the keys of an object, of the entries of a `Map` and the members of a `Set` is
  ignored, with a warning, unless the path is in `orderedPaths`, the configuration of the
  instance given to `create`.
- 0 is −0, with a warning; NaN is NaN.
- What became of a proposal is in the observable `lastProposal`, with a `seq`; the return of
  `attempt` is the one of 1.8.0.
- A regex and an error are typed values, `regex` and `error`.
- The version 1.10.0-alpha.1, used by Jared without npm publication.

**Validated by Daniel on 2026-12-14** (the author's choices, below, all as recommended): a key of
a `Map` which holds `undefined` is a key it has; `[undefined]` is not `[]`; a sparse array keeps
its holes; the draft copies an observable instance of a class with its prototype, its computed
values and their setter; the report writes with `=` and `delete`; `lastProposal`'s `seq`,
`stepId` and `patches` as below; a path of `orderedPaths` which names no `Map` nor `Set` is said
once on the console at creation, kept, and no error; the conversions of regexes and errors live in
Ravioli until the JavaScript profile has its shared package.

**Postponed:** a wildcard in `orderedPaths` (`/rooms/*/queue`). **Decided apart** (2026-12-14):
an instance of a class MobX does not observe, a strong warning in the beta and a refusal before
the stable release (see "1.9.0 — beta, before the stable release" above).

- **A proposal which changes nothing is not a step** (decided by Daniel on 2026-12-08). Accepting
  depends on the guards only, stepping on the change only; three outcomes, as in TLA+: refused (no
  guard passed, no step), accepted with a change (a step, `⟨A⟩_v`), accepted without effect (no
  step). "Changed" is one strategy, always the same, correctness before speed: the deep
  structural difference between the model before and after the acceptors, item by item at every
  level, with no shortcut by reference (a new reference to the same content is no change). An
  empty difference: the step id does not tick, no step reaction runs (NAP and awaited ones
  included), the control states are not computed again, the representation is not derived again,
  a cancelable action which waits is not made stale, the author of an `attempt` is told at once.
  `src/lib/sameState.ts`, tests in `src/api/tests/unchangedStep.spec.ts`.
  - **The step in two phases** (a quick fix, decided by Daniel on 2026-12-09; `src/lib/draft.ts`,
    tests in `src/api/tests/twoPhaseStep.spec.ts`). (1) The draft: the acceptors, and the
    conditions after the first of them, work on a plain copy of the model, which MobX does not
    see; they write and take back as they like. (2) The report: the draft is compared with the
    model; nothing differs, nothing is written and no step is taken; otherwise only what differs
    is written in the model, in the step's one action. The model stays the same object; a node
    which did not change keeps its reference (a view on it does not run again); a node written in
    place stays the node, a node replaced stays replaced; an alias the draft makes is an alias in
    the model; an array keeps what it starts and ends with and splices the middle (a shift is one
    removal, the nodes it moves are kept). An `observe` or an `autorun` on the model sees nothing
    during the step nor when nothing changes, and a real change once. What the comparison ignores
    (an order, a zero's sign) is not written, so the model keeps it, and is said, in a real step
    too. A node of the model the payload holds is, for the acceptors, its copy in the draft: the
    payload is given in the draft's terms (the payload given is left as it is), so `remove`,
    `indexOf`, `includes`, `has`, `delete` and `===` find it, as in 1.8, and a condition answers
    the same alone or after a mutator. The draft reads MobX by its public API only, so that the
    production build of MobX runs it (`yarn test:production`). **Author's choices, validated by
    Daniel on 2026-12-14, except the instance of a class MobX does not observe (decided apart: a
    strong warning in the beta, a refusal before the stable release):** the draft copies an observable instance of a class with its prototype and its own
    fields, without calling its constructor, and keeps the computed values of MobX (a getter which
    reads the draft), and its setter (a setter of a computed value runs on the draft, as it ran on
    the model in 1.7; MobX gives no name for it which its production build keeps, so the draft
    finds it as the one function of the computed value besides its derivation and its comparer:
    to be checked again when MobX moves); a sparse array keeps its length and its holes (MobX
    reads them as `undefined`, JSON writes them `null`, as in 1.7); **an instance of a class MobX
    does not observe is not copied** (a private field, what its constructor closed over, would be
    lost): the draft and the model share it, it is compared by reference, and it is said once per
    path (`opaque`). What is written in it changes the model at once, during the draft, with no
    step and no reaction; in 1.8 the same write was a step (MobX did not hear it either, so its
    patches could not be written). The draft's arrays, maps and sets have
    the methods MobX gives (`replace`, `remove`, `clear`, `spliceWithArray`, `merge`), but one the
    acceptor makes during the step is plain; the report writes with `=` and `delete`, as an
    acceptor of 1.8 wrote in the model (MobX hears them through its proxy; a field a class gave
    without telling MobX stays unobserved, as it was); a field the acceptor leaves with
    `undefined`, or one the object does not let go of, holds `undefined` rather than being deleted
    (MobX's `remove` on an instance of a class throws in development and breaks it in production).
    **Known limit:** a node an acceptor keeps from one step to another, outside the model, is a
    node of that step's draft, a copy; one made observable by its class is given to the model as
    it is, so a later step which puts it back writes in the model before the report.
  - **The patches** are those of the report: the net difference, in the order of the model, no
    longer the journal of the acceptor's writes (`n = 1; n = 0` gives none; a shift gives one
    removal). **They are not the patches of 1.8:** where the order of the writes differs from the
    order of the model, net writes come in another order (three tests of `stepPatches.spec.ts`
    now expect the order of the model), and the writes in the middle of a step are gone. They
    still lead a
    JSON copy from before to after, and the inverse patches back. In Jared, nothing reads
    Ravioli's `delta.patches`: conception's hub (`conception/src/live/hub.ts`) observes the model
    itself through `server/mobx-jsonpatch` and sends what one MobX action wrote as one batch; with
    the report it receives the net writes of the step, in one batch, and nothing for a proposal
    without effect; the studio's `jsonPatchApplier` applies what the core sends, in sequence. To
    be checked on each before Jared moves to 1.9.0. Where the report splices the middle of a list,
    an item moved in the middle can be told as an object removed and one added: valid, and
    larger than a writer which pairs items by id.
  - **What 1.9.0 (the 1.10 alphas) asks of its callers** (Jared's own work, apart; nothing changed in Jared here):
    - an acceptor receives a draft, plain objects which are not MobX's: a helper which calls
      MobX's `set`, `remove` or `extendObservable` on what a mutator is given must fall back to `=`
      and `delete` when it is not observable (conception's `writeInPlace` and `writeList`);
    - a proposal accepted which changes nothing is `accepted` and starts no step reaction: whoever
      waits for a reaction to know the step is over must read `lastProposal.outcome ===
      "unchanged"` and go on at once (conception's queue of the SI, `present` waiting on `ended`);
    - a node kept from one step to the next outside the model is a copy: keep ids in the model;
    - a native RegExp or Error in the model: convert it (`toRegexValue`, `toErrorValue`);
    - an instance of a class MobX does not observe: what is written in it changes the model at
      once, with no step and no reaction (in 1.8 it was a step); make it observable, or keep its
      data in the model;
    - a payload is given in the draft's terms through its lists, maps, sets and plain objects
      only: an instance of a class given in the payload which holds a node of the model is not
      translated, and the node it holds is the model's, not the draft's copy;
    - the patches of a step are the net difference in the order of the model.
  - **What is returned** (decided by Daniel on 2026-12-09): the attempt is the one of 1.8.0,
    `accepted` or `rejected`, nothing added; an accepted proposal which changes nothing is
    `accepted`. What became of the proposal is in `lastProposal` (below). A proposal with no
    mutation runs no guard and is `rejected`, with an empty `rejected`, as before.
  - **`lastProposal`** (decided by Daniel on 2026-12-09; `src/api/tests/lastProposal.spec.ts`): a
    MobX observable beside `lastAttempt` and `stepId`, the outcome of the last proposal the model
    examined, `{ outcome: "rejected" | "unchanged" | "stepped", seq, stepId, patches?, warnings }`.
    Written in the step's action, with `lastAttempt`: at once for a refusal or no change, as the
    author is told; once the step is taken and its control states computed, for a step.
    `lastProposalBox` is the box behind it: in one action (a chain of steps the reactions start
    included), `observe(container.lastProposalBox, …)` sees each outcome, in order, an `autorun`
    or a `reaction` the last. No journal in Ravioli: keeping one is the reader's business.
    `warnings` holds what the comparison ignored or found outside the validators' words (an
    order, a zero's sign, a native RegExp or Error), whatever `warnOnIgnoredChanges` says: the
    option only quiets the console. **Author's choices, validated by Daniel on 2026-12-14:** `seq` counts
    the proposals the model examined, from 1; one discarded before (stale, locked, not allowed) is
    not counted; `stepId` is the step id once the proposal is examined; `patches` are there when
    the container has a step reaction, and are written when the step is taken: a step whose
    patches nobody reads now writes them (in 1.8 it did not); a path of `orderedPaths` which
    names no `Map` nor `Set` is said on the console at creation, not in `warnings`.
  - **Absent and empty, as TypeScript reads them** (decided by Daniel on 2026-12-09): a field of
    an object which holds `undefined` is a field which is absent, at every depth (adding one, or
    taking one out, changes nothing); `null` is a value of its own, so absent → `null` and
    `null` → `undefined` or absent are changes. **Author's choices, validated by Daniel on 2026-12-14:**
    an array is not a set of fields: `[undefined]` in place of `[]` is a change, its length and
    its items are read; a key of a `Map` which holds `undefined` is a key it has (a `Map` is read
    by `has`, not as optional fields).
  - **What has no order in TLA+ and Z3 has none here: objects, maps, sets** (decided by Daniel on
    2026-12-09): another order of the keys of an object, of the entries of a `Map` or the members
    of a `Set`, alone, changes nothing: no step, the model keeps its order, and Ravioli warns with
    the path, unless the container is created with `warnOnIgnoredChanges: false`. At every depth.
    With a real change elsewhere, a step, the model keeps its order there too (only what differs
    is written), and the reorder is said. An array keeps its order: it is its content.
  - **A map or a set declared ordered** (decided by Daniel on 2026-12-09): its order of insertion
    is its content, another order is a step, without a warning. It is declared by the
    configuration of the instance, `ContainerOption.orderedPaths` given to
    `create(data, { orderedPaths })`, as JSON pointers: `["/queue", "/rooms/0/queue"]`, a key with
    `/` written `~1` and one with `~` written `~0`. In time, generated from the spec by the
    language profile (TS-SV-17). **Author's choice, validated by Daniel on 2026-12-14:** a listed path
    which names nothing, or no `Map` nor `Set`, in the model the container is created with is said
    once on the console, and stays in the list; no error. **Postponed by Daniel on 2026-12-14:** a
    wildcard (`/rooms/*/queue`), not made.
  - **0 and −0** (decided by Daniel on 2026-12-09): the same, as `0 === -0` in TypeScript, as in
    TLA+ and Z3; NaN is NaN; `===` for the rest. When only the sign of a zero changed: no step,
    the model keeps the zero it had (so `1 / x` reads the same), and the same warning, under the
    same option. With a real change elsewhere, the model keeps its zero there too, and the change
    is said.
  - **A regex and an error are typed values** (decided by Daniel on 2026-12-09; `src/lib/values.ts`,
    tests in `src/api/tests/values.spec.ts`): `{ kind: "regex", source: string, flags: string }`,
    the flags sorted, each once (a native RegExp gives them so already); `{ kind: "error", name:
    string, message: string, code?: string }`, `name` its kind (`TypeError`, or the program's
    own), `code` when the native error has one (Node's `ENOENT`), the stack left out (it says
    where, not what, and changes from run to run), no `cause` for now. A model compares them as
    any record, field by field. In a spec and the validators they are records: in TLA+
    `[kind |-> "regex", source |-> s, flags |-> f]` and `[kind |-> "error", name |-> n, message
    |-> m, code |-> c]`, an absent code being a value of its own (`"none"`, or a set of zero or
    one code); in Z3 datatypes `Regex(source: String, flags: String)` and `Error(name: String,
    message: String, code: Option[String])`. Nothing is changed in spec-validate here. The
    JavaScript profile converts at the edges: `toRegexValue` and `toErrorValue` when a native one
    enters the model, `fromRegexValue` and `fromErrorValue` to have it back; the known errors come
    back as themselves, another name as an `Error` of that name. **Proposed, validated by Daniel
    on 2026-12-14:** these conversions live, in time, in a package shared by the JavaScript profile
    (TS-SV-17), which spec-validate and Ravioli both use; they are in Ravioli, exported, until it
    exists. A native RegExp or Error found in the model is compared as its typed value (through
    the same conversions) and said once per path, with what to keep instead, on the console and in
    `lastProposal.warnings`.
  - **Behaviour which changes**: a "refresh" action which changes nothing no longer runs the
    reactions, nor ticks a `previous` control state, nor makes a pending cancelable action stale.
    A control state predicate which reads `acceptedMutations` is not told of such a proposal.
  - **What the observers see**: the step in two phases above (the quick fix decided by Daniel on
    2026-12-09) replaced the other ways studied the same day, a representation as a structural
    copy and a transaction alone (spike on the local branch `spike/ravioli-observateurs`, never
    merged; `_nuit-alpha/m30/spikes/sortie-stricte/RAVIOLI-OBSERVATEURS.md`). The representation
    stays the model: no change of API.
  - **Cost, measured** (`yarn measure`, 50 000 nodes, an awaited reaction): a step which writes one
    field went from 13 µs to 111 ms; a sort from 14 ms to 99 ms; other steps 50 µs–14 ms →
    90–170 ms. Measured again on 2026-12-09, with the comparison without order: 80 ms for one
    field, a push or a shift, 87 ms for a sort, 148–153 ms in a set of 1000 objects, 240 ms for a
    map whose key is deleted and set back (no step any more: the order is given back, a warning
    each time); an adversarial review measured 1.5 to 3 times more than the first figures, part
    of it from a busy machine: to measure apart before a release.
    Proportional to the size of the model, as the comparison reads it whole, twice.
    **With the step in two phases** (2026-12-09, the same model of 50 000 nodes, an awaited
    reaction, a few steps timed apart): 520–550 ms a step, with or without a change (one field,
    a push then a pop, a shift, a sort): the draft copies the model, the snapshot reads it, the
    comparison reads both. The whole `yarn measure` the same day: one field 352 ms, push or pop
    525 ms, shift and push 598 ms, a map key deleted and set back 644 ms, sort 705 ms, a set of
    1000 objects 638–1033 ms; memory unchanged (97 MB after 3945 steps); a small model (a list
    replaced by the same items) 111–278 µs a step. **1.10.0-alpha.2** (2026-12-09, three rounds of
    six steps a case, the machine not calm: load average 12 to 15, other sessions running): on
    the model of 50 000 nodes, **470 to 930 ms a step, most between 540 and 650 ms**, with or
    without a change (one field, a push then a pop, a shift, a value of a map, a set); on a
    small model, about 11 µs a node: 0.5 ms for 22 nodes, 2.3 ms for 200, 23 ms for 2 000.
    The whole `yarn measure` runs some 4 000 steps on 50 000 nodes: past 30 minutes at this cost,
    its number of steps is to be cut. Slowness accepted by Daniel; no study of how to make it faster here (a
    way with Immer is Daniel's to start). m30 and kanban not measured again: the study's harness
    (`cout-diff.mjs`) runs spec-validate with its own Ravioli 1.7; to be measured once
    spec-validate uses 1.10.0-alpha.1.
    The test suite (small models): 10.5–14.5 s on 1.8.0 and 11.3–12.6 s after, timed at the same
    moment, in the noise. On m30's container (a model of about 950 bytes) the impact study
    measured a deep difference at 63 µs a step, +25 % on a full exploration of the spec
    (108 s → 135 s); kanban in the noise. The way to make it cheaper without
    changing the rule: compare only what the step wrote, from the recorder's touched paths, which
    needs the recorder on every container.

## After 2.0 (a later release, not 2.0)

- **A running model gains a field** (Daniel, 2026-12-24, "maybe for alpha.5"; a note, not a lot yet). Today
  writing a field the model does not declare raises nothing and the field survives an undo (Wizar's remarks 1–2 on
  alpha.3). Daniel's decision: no error and no separate freeze of objects (`preventExtensions`) for now; the hole
  is closed with this change instead. What it needs: an explicit step that declares the new field on the running
  model; the live objects migrated to the new shape in that step; an undo that takes the declaration back with
  everything else; and, decided with it, what a write to an undeclared field does once a field can be declared.
- **Benchmark the promise of a bound action.** In 2.0 a bound action (`shop.actions.buy()`)
  returns a `Promise<void>` that resolves once its proposal is processed, without the outcome
  (Daniel, 2026-12-20; `packages/crafter/spec/RAVIOLI-NEXT.md`, N20). One promise is made per call,
  awaited or not. To measure in a later release, not before 2.0 (Daniel's correction, 2026-12-20):
  the cost per call against a small step (1–5 µs), its allocation and GC share, for a game at 60
  actions per second and at high cadence (a burst of 100 000 calls; 10 000 calls per second
  sustained), and against a lazy thenable that makes the promise only when `then` is called. What
  it must keep true: `await` works, and an error that rejects the promise is never swallowed.
- **A chain optimiser for projections** (Daniel's idea, 2026-12-20; after the projections milestone):
  reorder the operators of a projection chain as a database planner does (for example filter before
  sort, a filter moved ahead of a map that does not feed it), so the developer writes the chain in the
  order that reads well and the engine runs it in the order that costs least. It relies on the
  properties the projections contract already gives: operator functions are pure, read only their
  item and the `with` context, and write nothing (`packages/ravioli-next/spec/VIEWS.md`). Before any
  rule enters, the result of the reordered chain is checked equal to the written one by the
  differential tests, and each rule is kept only on a measured gain.
- **Projections milestone (Daniel, 2026-12-20), run in parallel with the Alpha 2.0 milestone** — contract
  `packages/ravioli-next/spec/VIEWS.md` (`61a5f32`: operators consume patches only, decoupled from the
  container, runtime modification of a chain, two stages server / client), plan revision at the top of
  `IVM-2.0-PLAN.md` (27.5 to 38.5 days, the client connection lot L6 last and a condition of closure).
- **Moved into 2.0 (Daniel, 2026-12-20): the generic incremental view framework** — plan in lots
  `~/dev/_perf-ravioli/IVM-2.0-PLAN.md` (P0 skeleton, L2 engine, L3 output with an end-to-end gate, L1 hook,
  L4 `view()` API, L5 safeguards); reconciliation stays the fallback and the oracle. The text below is the
  earlier entry, kept for its figures. ~~**Incremental operators and incremental views for the representation.**~~
  2.0 ships the representation by
  reconciliation only (Daniel, 2026-12-20): one function, its result reconciled by id; it holds under 5 ms to
  ~3 000–4 000 items and costs 85 ms per step at 50 000 (`REPRESENTATION-STUDY.md`). After 2.0: operators driven by
  the step's batch (`each`, `count`, `sum`, `where`, `orderBy`; names to submit to Daniel), 7.6–9.0 µs per step at
  2 000 and 50 000 in the study (a sorted view 153 µs per changed key at 50 000); and a module of incremental views
  (DBSP / Materialize style) fed by batches — IVM spike (`IVM-SPIKE.md`, GLaDOS, 50 000 moving units, 1 reader, ms
  per step at k = 1 / 100 / 5 000 moved): incremental 0.009 / 0.41 / 25.5, recompute + reconcile 5.9 / 10.8 / 30.8,
  full recompute by reference 53 / 57 / 78 (MobX 28 / 29 / 49); a moving player removes its advantage over
  recompute + reconcile (9.6 vs 10.9 ms); it loses to a plain JS recompute at k = 5 000 (4.2 vs 1.05 ms); needs an
  O(N) index and hand-written operators. Open question for that lot: an item function reads only its item, the rest
  through a declared context (or a tracked mode at three times the memory).
- **Node state in one class, slots by rank.** Daniel (2026-12-20): `observable()` must not cost declared
  models more than one more declared model does, and the engine is not duplicated for `observable()`. Today
  every extra shape (a second field name, a second declared type, an `observable()` family) makes the shared
  write sites polymorphic: `root field` 0.27 µs alone, 0.49 with a second field name, 0.50 after
  `observable()`, 0.61 with eight declared types (PC1, `MIXED-PROCESS-DESIGN.md`). A node state held in one
  object of one class, with fields addressed by rank, measured 275–310 ns per step whatever the types, fields
  and families in a stand-alone trial (254 alone, 414–652 today), at the price of +37 % on a single-type read.
  To try in the real core after 2.0, behind a measure; it also removes the ~10 ms transient re-optimisation
  when a kind of object appears or disappears (accepted for now).
- **Signed steps against false branches, with peer-to-peer.** From 2.0 a batch is placed by the pair
  (epoch, step), as in Raft: the epoch grows at each revert, pairs compare by epoch then step, a
  higher epoch is the newer branch ((0, 100), revert to the state of step 90, then (1, 91)); and the
  batch format has an optional field for a signed hash of the step and of its parent (HMAC, or a
  signature per peer) (Daniel, 2026-12-20). Turning it on goes with peer-to-peer, in a later
  release: who signs, key distribution, what a receiver does with a batch whose hash does not
  chain to its parent, and the cost of a hash per step (1–5 µs on a small batch, far more on a
  large one: an option, never the default hot path).

## The link package: synchronisation between nodes (decided by Daniel, 2026-12-21)

**Distributed synchronisation is not Ravioli's.** A separate package (provisional name `@warfog/link`) carries the
communication between nodes, whether they share one Node process or sit across a network, over a transport it does
not own (in-process channel, WebSocket, HTTP, anything that moves bytes). Crafter stays the reactive core of one
container; Ravioli stays SAM on one instance. Each item below says where it now belongs and what Crafter or Ravioli
must expose for the link package to plug in.

| Item | Stays in | What Crafter / Ravioli expose |
|---|---|---|
| Numbered batches (one per root transaction, patches and inverse) | Crafter | already: `onBatch`, `batchId`, the batch format; to add: the epoch in the batch (below) |
| `applyBatch` and the refusal of an out-of-sequence batch (`BATCH_GAP`, changes nothing) | Crafter (the check), link (what to do on a gap) | already: `applyBatch`, `BATCH_GAP`, stable codes |
| Order of batches between nodes, buffering, resend | link | the batch number (and the pair below) |
| (epoch, step) on batches, `forkFrom` on the first batch of an epoch | Crafter (the field and its check), link (its use) | to add: the pair on the container and in batch / hydration (the six deliverables of RS5b) |
| Catch-up on reconnection and the snapshot at connection (dated snapshot, then batches; a gap → a new snapshot) | link | already: `getHydration()` (state + batch number); to add: the epoch in it |
| Buffer of recent batches to answer a catch-up (D4's 256 steps) | link | the inverse patches and the batch stream (already) |
| One writer or several (server owner, clients propose; peer-to-peer later) | link (the policy) | to add: Crafter's "who opened this root transaction" (an owner token or origin on the batch), so a node can tell its own writes from replicated ones |
| Question 11 of R3: an instance that follows another | link (the follower role) | Ravioli: a way to mark an instance as follower (actions refused or forwarded), its step number following the source's batches |
| The optimistic layer (a client's local writes before the server answers, divergence) | link | Crafter: `hold` / `undo` (already), "who opened" (to add) |
| Signed steps against false branches (HMAC or signature per peer) | link | Crafter: the optional hash field in the batch format |
| The client connection of the projections milestone (lot L6, Jared's hub, `mobx-jsonpatch` replacement) | link | the projections' patch output |

### Use cases of the link package (Daniel, 2026-12-21)

Treated in this package first; redistributed later to the right packages if needed. For each: who is authoritative,
how batches are ordered, the write policy, and what must be decided before.

1. **Peer-to-peer, no authoritative server; reference case: a first-person shooter with lag compensation.**
   Authority: the peers (no server of truth). Order: by (epoch, step) and a tie-break by origin; each peer predicts
   locally, then rewinds and replays when a remote batch dated in its past arrives. Writes: several writers on one
   model. To decide: the merge rule when two peers write the same field at the same step (last-writer-wins by
   origin, per-field ownership, or rejection); how far back a peer may rewind (the buffer of recent steps); the
   clock that dates a batch (logical step, or a shared tick); signed steps (who signs, false branches); whether a
   peer may refuse a remote step. (The old branch `feat/lag-compensation` holds earlier work to read first.)
2. **The representation split between client and server, the server keeping authority** (in place in Jared;
   the projections milestone's two stages). Authority: the server. Order: the server's batch numbers; a client
   applies them in order, a gap → a new snapshot. Writes: one writer (the server); clients send proposals (actions),
   never writes. To decide: what a client may receive (the server-side projection, stage 1) and what it computes
   itself (stage 2); the snapshot's date and how a client resumes; whether a client keeps an instance of its own
   (Ravioli) or only a container fed by batches.
3. **Optimistic UI.** Authority: the server. Order: the server's batches; a client's local steps sit above them,
   are confirmed or taken back when the server's answer arrives. Writes: the client writes locally (held steps),
   the server alone commits. To decide: how a local step is matched with the server's batch that confirms it
   (an id carried by the proposal); what a refused optimistic step shows (undo, then the server's state); several
   optimistic steps in a row (a stack of held steps, today one at a time in Crafter); what readers see meanwhile.
4. **The distributed placements described on sam.js.org** (read in full on 2026-12-21; `samjs.org` does not
   resolve). The site separates "where the elements run" from the programming model and the wiring; the model's
   location is the authority in every option; its one concurrency rule: "the model is a critical section that
   must be synchronized" (Lamport's bakery algorithm for hard cases).
   - 4a. **State, model and actions on the server; only the view on the client** (interactive wiring): the client
     posts inputs, the state representation is the response. Authority: server. Order: request / response. One
     writer.
   - 4b. **Isomorphic options #1 to #5**: #1 view on the client, actions + model + state on the server (preferred
     when authorization matters); #2 view + actions on the client, model + state on the server (`present()` over
     HTTP); #3 view + model + state on the client, actions on the server (they return a proposal as JSON); #4 view +
     state on the client, actions + model on the server; #5 view + actions + state on the client, model on the
     server. Authority: wherever the model is. Order: one proposal at a time to the model. One writer: the model.
   - 4c. **Actions executed on a server** (#3, and the blog sample: `init()` and `present(data)` endpoints): the
     action calls its APIs with no side effect on the model, then presents. To decide: how a long action is
     cancelled or made stale when another proposal passes first (the site's concurrency note: a later action may
     present "as if the first would never have been triggered").
   - 4d. **Two instances composed, one on the client and one on the server**, one view `V = Ss(Ms) + Sc(Mc)`; the
     client calls a server action, usually from its nap; the server never calls client actions and may deliver the
     client instance in its representation. Authority: each instance over its own model. Order: per instance. To
     decide: how the two step numbers relate, and how a server representation carries a client instance.
   - 4e. **Synchronised client and server models** (the same data presented to both; the site marks it "initial
     thoughts"). Authority: not given by the site. To decide: everything (authority, order, conflicts).
   - 4f. **Headless SAM, a stateful API**: no view; the server turns a request into an intent then a proposal; the
     state function sends the response, then runs nap; a user session may be mounted in the model. Authority:
     server. To decide: the session model (one container per session or one shared), and what nap may do after
     the response.
   - 4g. **Server-side and client-side time travel** (SAFE): snapshots of the model after each action, restored on
     demand. To decide: whether a jump is broadcast as a batch (today one ordinary batch, `restore` / `reset`) and
     how other nodes follow it (the epoch).
   - Also listed by the site without detail: a dual-client game with session-based state (Tic-Tac-Toe on
     Firebase) and a CRUD app with session management on AWS Lambda / DynamoDB.

**To decide before starting**: one writer or several for the first release (Daniel's earlier rule: one writer per
model, the server owns it, peer-to-peer out of scope); the follower semantics of question 11 (refused or forwarded
actions); where the epoch lives once Crafter carries it (Ravioli's `instance.epoch` today); the shape of "who opened"
in Crafter; the transport interface (one for in-process and network); and the package's name.

## Long-running acceptors

**Origin.** Jared's `conception` service holds each information system in a Ravioli container
(spike of 2026-10-22). Accepting some proposals needs a model checker to run on the specs: today
110–350 ms, but minutes on large specs. The checker and its verdict are, in essence, the
**condition of an acceptor**: "accept this version only if the checker says the spec still holds".

**What we do meanwhile.** The long work is done in the **action**: the checker's verdict is the
proposal's payload, the acceptor stays an instantaneous guard on that payload, and the container is
locked by an external queue from the start of the action to the end of the step (nothing else is
presented meanwhile, so the proposal is always computed on the current state). The action waits on
a supervised job, not on a bare promise.

**What Ravioli could offer instead.** An acceptor whose condition is a long computation:

```ts
publish: {
  condition: longCondition({
    run: (snapshot, { signal, progress }) => job,   // a supervised job, run outside the event loop
    timeout: 10 * 60_000,                           // past it, the condition is false, with a reason
  }),
  mutator: (data, payload) => { … },               // applied at the end, at once
}
```

What it must guarantee:

1. **The step stays atomic, however long.** The container is locked from the moment the step starts
   until its end, minutes if needed. The model is read-only during the condition; the mutator
   applies everything at the end. Observers keep seeing the previous state until then.
2. **Proposals presented meanwhile are queued, never dropped.** Done in 1.8 for the reactions (see
   "Done" below): the queue a long condition needs is the same one.
3. **A long condition is a supervised job, not a promise.** A promise survives nothing (restart,
   deploy), reports nothing and cannot be stopped. The job has an id, a state (queued, running,
   done, failed), progress, a timeout and cancellation, runs in a worker or a process, and returns
   its result as a message.
4. **Every step ends (liveness).** Timeout or manual cancellation make the condition false, with
   the reason recorded; the lock can never be held forever.
5. **No half state.** A crash during the step applies nothing (the mutator runs at the end). An
   intent journal lets the container tell each author their intent did not complete, or present it
   again. Since 1.8 a step can be taken back and each author is told (`attempt`); what is missing
   is the journal of the intents which were still waiting.
6. **Progress is not state.** It is published outside the model (a separate observable), so it
   creates no step and no transition.
7. **The lock is per container.** Other containers keep running.

## Several containers on one graph

**Origin.** Jared's lineage module (November 2026) holds a client's whole dependency graph in one
container: values, results, and "depends on" edges, with each step persisted by an awaited
reaction. A container takes one step at a time, the write included, so every author of that client
waits in the same queue. Scaling out means several containers working on the same graph in the
database.

**What we do meanwhile.** One container per graph, and the queue is measured before anything is
cut.

**What does not help.** Several containers each holding the whole graph and each accepting writes.
The database still has to put the writes in one order; the loser's write fails and its step is
undone. That buys failover, not throughput.

**What Ravioli could offer instead.** Composition, in the manner of React components: each
container manages one part of a larger graph. A parent holds what is shared (reference values: few
writes, many readers), children hold what depends on it. Dependencies go one way, parent to child.
A step accepted by the parent reaches each child as a fact the child does not refuse, and the
child's own acceptors work out the consequences in its part. A child which wants the parent to
change presents a proposal to the parent, whose acceptors decide. Earlier attempts live on the
branches `feat/add-child` (2022) and `next` (2025).

What it must guarantee:

1. **The model does not know who manipulates it.** Nothing in the data says which container holds
   which part: no owner on a node, no container id in the model. The cut belongs to the containers,
   so the same graph can be cut another way later, or not at all.
2. **A step stays atomic inside a container; nothing is atomic across two.** A consequence crosses
   from parent to child late. Whatever must be exact at a given moment is checked against the
   parent at that moment, by fingerprint: a child keeps the fingerprint of each upstream value it
   used.
3. **A dependency across parts is an address and a fingerprint**, never a reference in memory.
4. **One writer per part.** A write names the step it expects to follow and the database refuses
   any other, so two containers can never both write the same part.
5. **A child receives the parent's steps in the parent's order**, none lost and none twice, across
   a restart of either.
6. **A sleeping child costs nothing.** What the parent accepted meanwhile waits for it and is
   applied when it wakes.

**What already bites today.** Two containers which hold the same node, in memory, do not know of
each other. Since 1.8 a container takes back every write made in its model during a step whose
write fails, whoever made it: container B, taking its step back, undoes what container A wrote in
the shared node meanwhile, and saved. A is left with a model behind its database and an attempt
which says `settled`. Nothing refuses it, the README only warns. Guarantee 3 above is the way out.

## Smaller items found on the way

- **A public view of the step in progress, for "no change by content".** Jared's adapter (spec-validate
  `src/engine2.mjs`, `stepNotebook` and `settle`) makes 2.0 take no step when a step's writes leave every
  place equal by content to what it held, as 1.10 does; Crafter decides by identity. It reads Crafter's
  internal notebook of the step (`$touched`, `modelsTouched`, `collsTouched`, `beforeView`, `pub`), held by
  a test that breaks if they change. The public JSON patches cannot serve: they are built at commit, after
  `hasNetChange()` has decided, and carry values, not the objects to give back. To add: either
  `container.stepChanges()`, valid inside a transaction (slots `{ node, key, before }`, lists
  `{ list, linesBefore }`), or `container.settle(same)`, a content equality applied before `hasNetChange()`.
  Found 2026-12-24; not blocking, the adapter's access is isolated in one function. A value written then put
  back (`b1a9f734`) used `$vstep`, `$touched`, `$c.stepNo` the same way.
- **Bench: warm up after the forced garbage collection.** The main bench calls `gc()` before each window of
  1 000 steps; right after a full collection steps cost about double for some 500 (2 000 nodes) to 900 (50 000)
  steps, so a window measures the collector's aftermath as much as the step. A warm-up after `gc()` (or
  `--single-threaded-gc`) removes it: on "set member (rotating)" at 50 000 nodes the ratio to MobX falls from
  2.10–2.51 to 1.3–1.65. The historical tables would have to be measured again with the new protocol. Decided by
  Daniel (2026-12-21): later, not for the alpha.
- **Reconcile without rewriting whole lists.** The internal reconcile replaces arrays wholesale
  (2–2.5× the state size in patches on Jared's spike); a keyed reconcile would let observers emit
  minimal patches.
- **A restore which is taken back.** When the awaited reaction which follows a `restore` or a
  `reset` fails, the container stays on the given state: a jump is not a step and nothing of it is
  recorded. The recorder could record a jump as it records a step.
- **No half state when an acceptor throws.** A mutator which throws in the middle of a proposal
  leaves what the mutators before it wrote, and what it wrote itself: no step is taken, the model
  is changed all the same. The recorder holds what is needed to take it back, but only containers
  which have a reaction have a recorder.
- **No half step when a control state predicate throws.** The model is written and the step id has
  ticked, the control states are those of the step before and the reactions do not run.
- **A time limit on an awaited reaction.** One which never ends keeps the container closed for
  ever: what waits behind it waits, `restore` and `reset` are refused, and nothing cuts it. Two
  containers which each await an `attempt` on the other from an awaited reaction are the same
  case.
- **Measuring the queue.** Nothing tells how many proposals wait, nor for how long. It is what
  "Several containers on one graph" asks for before anything is cut.
- **A switch for the recorder** (postponed). Install the recorder only when a step reaction is
  awaited or declares that it reads the patches. Today any step reaction has the model listened
  to: at 200 000 nodes, creation 0.5 → 1.3 s and memory 219 → 367 MB against 1.7.0.
- **What a step still costs beyond what it changes** (`yarn measure`):
  - the first key a step removes from a `Map`, a `Set` or an object costs one pass over its keys,
    to give the key its place back should the step be taken back, and its return puts back behind
    it the keys which stood there: neither has a way to put a key in the middle;
  - a step which gives objects to a `Set` costs one pass over that set, once for all it was
    given: MobX reports the value a set was given, not the observable the set made of it. Until
    the step is over these members are not listened to: a mutator which adds one and writes in it
    right away has both told as one write;
  - reading the patches of a step which writes in a `Set` of objects, or gives it a member or
    takes one, costs the JSON of each of its members: a member is named by its JSON, and a patch
    has to know which names are taken (3 ms on a set of 1 000 objects);
  - reading the patches of a step which wrote in an item of a list costs one pass over that list,
    once per list, to find the index of the item; a step which writes in items and moves them in
    turns pays it each time;
  - the objects which have no proxy (the instances of a class, every object under
    `useProxies: "never"`) are gone through before each return and each reading of the patches,
    to count the fields they were given since: MobX tells nobody of those. A model of plain
    objects, the usual one, has none;
  - `MobX` itself moves the whole list at each `shift`.
- **A model which holds what MobX does not observe.** A `Date`, an object which is not observable
  (an instance of a class which is not, a plain object kept by reference), a field MobX was not
  told of (a class annotated in part, a field annotated `false` or born after the creation) or an
  object used as the key of a `Map`, observable or not, can be written in without anybody being
  told. As long as the model holds one, no step
  is taken back, the step stands and the attempt says `STEP_NOT_UNDONE`, and the patches of a
  step are not read: reading them throws. Nothing says so when the container is created. It is
  all or nothing where it could be finer: a `Date` has one value, which could be compared before
  and after the step; a field could be compared the same way when it holds no object.
- **What is out of reach.** A `#private` field, a field which is not enumerable, what a function
  carries on itself: a step which writes in one is said taken back, and the write stays. The
  README says so; nothing refuses it.
- **A `Map` which is put in another order.** `replace` is the one write MobX tells nobody of when
  the entries are the same. The recorder wraps `replace` on each `Map` of the model, once for a
  map however many containers hold it, as an own property of the map, to keep the order it had.
  `ObservableMap.prototype.replace.call(map, …)` goes around it, and a map which can not be given
  a property (`Object.preventExtensions`) makes the creation throw. Wrapping the method on the
  prototype of MobX's maps, once for all, would close both: it changes MobX for everybody in the
  page. A way to be told by MobX would be better.
- **A container lives as long as its nodes on an engine without `WeakRef`.** The nodes hold their
  recorder weakly. Where a node is shared by many containers which come and go, what is left of
  those which are gone is dropped at the next write in that node.
- **A listener which was there before the container, and writes in the node it listens to.** Its
  write is heard before the one it answers. The recorder sees it and refuses from then on: steps
  stand, patches are not read. The recorder is now asked before each write of every node, lists
  included, to cancel what somebody else writes while a step is taken back; hearing them in order
  would still need to match each write with what follows it.
- **A model nested more than a thousand levels deep.** Listening to a model goes down it by
  recursion, one more call per level than MobX itself: about 1 100 nested levels are taken where
  1.7 took 1 300 to 1 400 (node 22, default stack size). Beyond, creating the container throws
  `Maximum call stack size exceeded`.
- **The order of the fields of an object.** A field which is removed and comes back is put back at
  its place. MobX has a public way for a `Map` and a `Set` (`replace`), none for an object: the
  recorder defines the properties again on the object MobX keeps behind its proxy. It finds that
  object in MobX's administration (`$mobx`) by what it is, not by its name, which the production
  build changes. The suite runs on the development and the production build of MobX 6.15
  (`yarn test`, `yarn test:production`), and was run by hand on both builds of 6.6.0, the oldest
  the package accepts.
- **A field kept by reference which comes back.** A field annotated `observable.ref`, removed by a
  step which is then taken back, comes back as a plain observable field: what is assigned to it
  later is made observable.
- **A custom representation which hands over a list made from the model writes in the model.**
  Already so in 1.7 (`lib/derivate.ts`, the refresh of an array): with
  `setRepresentation(({ data }) => ({ visible: data.items.filter((item) => !item.hidden) }))`,
  the first representation holds the items of the model themselves, and the refresh after
  `hide(1)` writes the new list over them: the model `[1, 2, 3]` becomes `[2, 3, 3]`. In 1.8 these
  writes happen outside of any step: no patch tells them and no return takes them back. A
  transformation which copies what it shows is not concerned. To reproduce:
  ```js
  let model;
  const list = createContainer()
    .addAcceptor("hide", {
      mutator: (data, id) => { data.items.find((item) => item.id === id).hidden = true; },
    })
    .addActions({ hide: "hide" })
    .setRepresentation(({ data }) => ({ visible: data.items.filter((item) => !item.hidden) }))
    .addStepReaction({ do: ({ data }) => { model = data; } })
    .create({ items: [{ id: 1 }, { id: 2 }, { id: 3 }] });
  list.actions.hide(1);
  // model.items, the model itself, now holds the ids 2, 3, 3
  ```
- **The types of the actions, and of `attempt`.** At run time each case below works; TypeScript
  does not follow:
  - An action called `name` or `length` is typed on `attempt` as the action and as the text or the
    number every function has, both at once: `const s: string = container.attempt.name` compiles.
    Calling it is typed right. `attempt` could be typed as an object which can be called, without
    what a function has.
  - After two `addActions` on one factory, `ACTIONS` is a union of the two sets: neither
    `actions.x` nor `attempt.x` compiles, whichever set `x` is in. Already so in 1.7 for `actions`.
    The second set could be merged into the first.
  - A container made by `createContainerFromJSON` has no action typed, neither on `actions` nor on
    `attempt`: the registry knows the actions by name only. Already so in 1.7.
- **The refresh of a custom representation is not locked.** A representation made by
  `setRepresentation` is refreshed once the step is over, outside of any presentation. Whoever
  listens to it with `mobx.observe` and sends an action is told in the middle of the refresh: the
  step of that action is taken then, and the representation, half refreshed, stays one step
  behind the model until the next step (`hp` written, `log` not). An `autorun` or a `reaction` on
  it are told at the end of the refresh and are right. Already so in 1.7. Locking the refresh as a
  presentation is, or giving its listeners their turn once it is done, would close it.
- **The creation is not a step.** The reactions which run at creation do so while the container is
  open: what they propose is presented at once, and an awaited one keeps nothing waiting.
- **A one shot reaction which starts a step at creation runs twice.** It is disposed of once its
  run is over, and the step it starts at creation runs the reactions before that. As in 1.7.
- **Waking a container from a copy.** A container created from stored data and `initialStepId`
  computes its control states as a brand new one does. A control state which depends on the past
  is answered as if nothing came before: a hero dead for long wakes up `JUST_DIED`.
- **The patches, where FS-001 is not written yet** (`specs/FS-001-json-patch-generation-interview.md`
  on `feat/json-patch`, sections 3 to 7):
  - `move`, `copy` and `test` are neither written nor applied. A sort is one `replace` of the
    array; a `move` per item would be smaller on a long list.
  - A patch is applied to a JSON copy only. Applying it to a live model (a `Map` and a `Set` are
    not objects there) is what a client which mirrors a container needs.
  - Two keys of a `Map` which read the same (`1` and `"1"`) are one in a JSON copy. The patches
    of a step which writes such an entry, or under it, or which gives the map another order, are
    refused: reading them throws. `jsonCopy` keeps the last of two twins, and names an object key
    by its JSON, without a word.
  - A `restore` hands its reactions the delta of the step it goes back to, and with it patches
    which are not what the restore did to the model (the README says what they are). A journal
    has to start again from a JSON copy after a jump: a restore could tell its own patches.
  - A model which holds a cycle has a JSON copy (`"[Circular]"` where it comes back) but its
    patches only tell the paths which do not go through the cycle. A member of a `Set` which holds
    the set is named from the member in a patch, from the root in the copy: the two differ, and the
    replay throws.
  - The patches of a step are read while its reactions run; later, reading them throws. Keeping
    them would mean writing them at each step, read or not.
  - Plain objects are not a source: the recorder only listens to MobX.

## Done

- **One name for each thing** (1.8). `representation`, `restore`, `attempt.stepId`, `Container`,
  `addControlState`, `setRepresentation`, `setStaticRepresentation`, `awaited`,
  `ContainerFactory`, `ReasonCode`, `ControlStatePredicate`, `ActionDeclarations`,
  `ActionDeclaration`, `ActionOptions`; the generic parameters `MODEL`, `MUTATIONS`,
  `CONTROL_STATES`. Each old name is kept, marked `@deprecated` (the README lists them), and the
  declarations keep their doc comments so that an editor shows it.

- **A built-in intent queue** (1.8). A proposal presented while a step runs waits for its turn and
  gets a step of its own, in arrival order, behind what the reactions of the step propose. It
  replaces the buffer which merged everything in one proposal.
- **A step is locked while its proposal is presented** (1.8). An action sent by a condition, a
  mutator, a control state predicate or whoever listens to the model meanwhile is discarded with
  `STEP_LOCKED`: in 1.7 it was presented inside the presentation, and its step taken in the middle
  of the first. The same while a `restore` (then `rollback`) or a `reset` puts its state in the
  model, and while a step is taken back; the reactions which replay the jump are not locked.
- **A step-end signal** (1.8). `attempt.<action>(…)`, on the container `create()` returns,
  resolves with the attempt of one proposal once nothing can change it anymore: the reactions of
  its step ran, and the steps they started.
- **Tell the author when a cancelable action is dropped** (1.8). Same `attempt`: a stale proposal
  resolves `discarded`, with `STALE_PROPOSAL`.
- **A step whose awaited reaction fails is taken back** (1.8), from what each write recorded,
  without a copy of the model. What waited behind it is refused with `PRECEDING_STEP_UNDONE`.
- **The patches of a step** (1.8). `delta.patches` and `delta.inversePatches`, RFC 6902, one patch
  per write in the model, from the same recorder as the return. `jsonCopy` and `applyPatch` read
  them.
