/**
 * Typed values for what JavaScript holds as objects of its own (decided by
 * Daniel on 2026-12-09): a regular expression and an error are records, as a
 * spec names them, a record in TLA+ and a datatype in Z3. A model holds the
 * record; the JavaScript profile converts at the edges, the native object in
 * when it enters the model, out when it is asked for. Since 1.10.0.
 */

/**
 * A regular expression. `flags` is sorted, each flag once: two regex which
 * match alike read alike.
 */
export type RegexValue = { kind: "regex"; source: string; flags: string };

/**
 * An error. `name` is its kind (`TypeError`, `RangeError`, or one of the
 * program's own); `code`, when it has one, as Node gives (`ENOENT`). Its stack
 * is not kept: it tells where it was thrown, not what it is, and changes from
 * one run to the next.
 */
export type ErrorValue = { kind: "error"; name: string; message: string; code?: string };

function sortFlags(flags: string): string {
  return Array.from(new Set(flags.split(""))).sort().join("");
}

export function toRegexValue(regex: RegExp): RegexValue {
  return { kind: "regex", source: regex.source, flags: sortFlags(regex.flags) };
}

export function fromRegexValue(value: RegexValue): RegExp {
  return new RegExp(value.source, sortFlags(value.flags));
}

export function toErrorValue(error: Error): ErrorValue {
  const value: ErrorValue = { kind: "error", name: error.name, message: error.message };
  const code = (error as { code?: unknown }).code;
  if (typeof code === "string") {
    value.code = code;
  }
  return value;
}

/**
 * The errors JavaScript knows by name. Any other comes back as an Error which
 * has that name.
 */
const KINDS: Record<string, ErrorConstructor> = {
  Error,
  TypeError,
  RangeError,
  SyntaxError,
  ReferenceError,
  EvalError,
  URIError,
};

export function fromErrorValue(value: ErrorValue): Error {
  const Kind = Object.prototype.hasOwnProperty.call(KINDS, value.name) ? KINDS[value.name] : Error;
  const error = new Kind(value.message);
  if (error.name !== value.name) {
    error.name = value.name;
  }
  if (value.code !== undefined) {
    (error as Error & { code?: string }).code = value.code;
  }
  return error;
}
