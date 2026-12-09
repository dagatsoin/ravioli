import { Patch } from "./patch";

/**
 * What the comparison of a step ignored, or found which the validators have
 * no word for, with the path of where it is in the model, as a JSON pointer.
 *
 * - `keyOrder`: the keys of an object, or the entries of a map not declared
 *   ordered, put in another order. The model keeps the order it had.
 * - `memberOrder`: the members of a set not declared ordered, put in another
 *   order. The model keeps the order it had.
 * - `zeroSign`: a zero whose sign changed. The model keeps the zero it had.
 * - `outsideVocabulary`: a native RegExp or Error in the model.
 * - `opaque`: an instance of a class MobX does not observe. It can not be
 *   copied as it is (a private field, what its constructor closed over): the
 *   draft and the model share it, it is compared by reference, and what is
 *   written in it changes the model at once, with no step and no reaction.
 */
export type ProposalWarning =
  | { kind: "keyOrder" | "memberOrder" | "zeroSign" | "opaque"; path: string }
  | { kind: "outsideVocabulary"; path: string; type: "RegExp" | "Error" };

/**
 * What became of a proposal the model examined (decided by Daniel on
 * 2026-12-09). Since 1.10.0.
 *
 * - `rejected`: no guard passed. No step.
 * - `unchanged`: accepted, but the model holds what it held. No step.
 * - `stepped`: accepted, and the model changed: a step was taken.
 *
 * `seq` counts the proposals the model examined, from 1, whatever became of
 * them: a gap tells one was missed. `stepId` is the step id once the
 * proposal was examined: the new one for a step. `patches` are those of the
 * step, when the container records them (it has a step reaction) and they
 * can be written. `warnings` tells what the comparison ignored.
 */
export type ProposalOutcome = {
  outcome: "rejected" | "unchanged" | "stepped";
  seq: number;
  stepId: number;
  patches?: Patch[];
  warnings: ProposalWarning[];
};
