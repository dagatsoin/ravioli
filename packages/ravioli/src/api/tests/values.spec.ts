import {
  ErrorValue,
  RegexValue,
  createContainer,
  fromErrorValue,
  fromRegexValue,
  toErrorValue,
  toRegexValue,
} from "../..";

/**
 * A regular expression and an error in a model are typed values (decided by
 * Daniel on 2026-12-09): { kind: "regex", source, flags } and { kind:
 * "error", name, message, code? }, records in TLA+ and datatypes in Z3. The
 * JavaScript profile converts at the edges: native in, native out.
 */
describe("the conversions of the JavaScript profile", () => {
  test.each([/a+b/, /a/gi, /x/y, /\u{1F600}/u, /a.b/s, /(?<n>a)/d, /b/gimsuy])("%s goes there and back", (re) => {
    const value = toRegexValue(re);
    expect(value.kind).toBe("regex");
    expect(value.source).toBe(re.source);
    const back = fromRegexValue(value);
    expect(back).toBeInstanceOf(RegExp);
    expect(back.source).toBe(re.source);
    expect(back.flags).toBe(re.flags);
    expect(toRegexValue(back)).toEqual(value);
  });

  test("the flags are sorted, once each", () => {
    expect(toRegexValue(new RegExp("a", "ygi")).flags).toBe("giy");
    expect(fromRegexValue({ kind: "regex", source: "a", flags: "yig" }).flags).toBe("giy");
  });

  test("an error without a code", () => {
    const value = toErrorValue(new Error("boom"));
    expect(value).toEqual({ kind: "error", name: "Error", message: "boom" });
    const back = fromErrorValue(value);
    expect(back).toBeInstanceOf(Error);
    expect(back.message).toBe("boom");
    expect(toErrorValue(back)).toEqual(value);
  });

  test("an error with a code, as Node gives", () => {
    const error = Object.assign(new Error("no such file"), { code: "ENOENT" });
    const value = toErrorValue(error);
    expect(value).toEqual({ kind: "error", name: "Error", message: "no such file", code: "ENOENT" });
    expect((fromErrorValue(value) as any).code).toBe("ENOENT");
  });

  test.each([TypeError, RangeError, SyntaxError, ReferenceError, EvalError, URIError])(
    "%p comes back as itself",
    (Kind) => {
      const value = toErrorValue(new Kind("bad"));
      expect(value.name).toBe(Kind.name);
      const back = fromErrorValue(value);
      expect(back).toBeInstanceOf(Kind);
      expect(back.name).toBe(Kind.name);
    }
  );

  test("an error of a name JavaScript does not know comes back as an Error of that name", () => {
    class ValidationError extends Error {
      name = "ValidationError";
    }
    const value = toErrorValue(new ValidationError("no"));
    expect(value.name).toBe("ValidationError");
    const back = fromErrorValue(value);
    expect(back).toBeInstanceOf(Error);
    expect(back.name).toBe("ValidationError");
  });
});

describe("typed values in a model", () => {
  type Model = { pattern: RegexValue; failure?: ErrorValue; n: number };
  function createForm() {
    return createContainer<Model>()
      .addAcceptor("live", { mutator: (data, write: (data: Model) => void) => write(data) })
      .addActions({ live: "live" })
      .create({ pattern: toRegexValue(/a/g), n: 0 });
  }

  test("a regex changed is a step", () => {
    const container = createForm();
    container.actions.live((data) => {
      data.pattern = toRegexValue(/b/g);
    });
    expect(container.stepId).toBe(1);
    expect(fromRegexValue(container.representation.pattern).source).toBe("b");
  });

  test("a regex recreated the same is no step", () => {
    const container = createForm();
    container.actions.live((data) => {
      data.pattern = toRegexValue(/a/g);
    });
    expect(container.stepId).toBe(0);
  });

  test("an error given, then its message changed, are steps", () => {
    const container = createForm();
    container.actions.live((data) => {
      data.failure = toErrorValue(new TypeError("one"));
    });
    container.actions.live((data) => {
      data.failure!.message = "two";
    });
    expect(container.stepId).toBe(2);
    expect(container.lastProposal?.warnings).toEqual([]);
  });

  test("a native RegExp in the model: said, by its path, with what to do", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const container = createContainer<{ re: RegExp; n: number }>()
      .addAcceptor("live", { mutator: (data, write: (data: any) => void) => write(data) })
      .addActions({ live: "live" })
      .create({ re: /a/, n: 0 });
    container.actions.live((data) => {
      data.n = 1;
    });
    expect(container.lastProposal?.warnings).toEqual([{ kind: "outsideVocabulary", path: "/re", type: "RegExp" }]);
    expect(warn.mock.calls[0][0]).toMatch(/\/re\b.*toRegexValue/);
    warn.mockRestore();
  });
});
