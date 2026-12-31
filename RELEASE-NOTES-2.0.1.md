# Release notes: 2.0.1

The first version of Ravioli 2.0 on npm: `@warfog/crafter`, `@warfog/projections`, `@warfog/ravioli-next` and
`@warfog/eslint-plugin-ravioli`, all `2.0.1`, from the branch `release-2.0`.

**The same code as 2.0.0** (`6f37eda`). Nine source comments of `@warfog/crafter` and `@warfog/ravioli-next` were
reworded (they named people, a machine, or files that are not in the repository); the build keeps comments, so the
built JavaScript and declarations differ from those of 2.0.0 in those comments only. The one file that reads its
version at run time is the eslint plugin's `meta.version`, which now says `2.0.1`.

What changes is only what publishing needs, in the four `package.json`:

- `private: true` is removed, and `publishConfig.access` is `public` (scoped packages are private on npm otherwise);
- `@warfog/crafter` is declared as a dependency of `@warfog/projections` and `@warfog/ravioli-next`, which load it at
  run time; `@warfog/ravioli-next` depends on `@warfog/projections` `2.0.1`. Every internal dependency is exact;
- `files`: the package holds `dist` (and `bin` for the eslint plugin), without the source maps, whose sources are not
  shipped, and without `dist/esm`, the intermediate step of the standalone ES module of `@warfog/ravioli-next`;
- `repository`: `https://github.com/dagatsoin/ravioli`, with the package's directory;
- `prepublishOnly`: the build (`build:esm` for `@warfog/ravioli-next`, which also writes `./standalone`);
- the repository's licence, MIT, copied into each package as `LICENSE`; the `license` field already said `MIT`.

The description of `@warfog/crafter` no longer says "phase 1: the tests only", and the README of
`@warfog/projections` no longer says the package is private.

The documentation is written for the published packages:

- each of the four packages has a README, its page on npm: the install line, what it is for, a first example, and
  links to the repository on the tag `2.0.1`;
- the README of the repository is now that of 2.0; the documentation of 1.x moved, whole, to `README-1.x.md`;
- `MIGRATING-1.x-TO-2.0.md` says what is renamed or gone from 1.x, gives the 2.0 form of each 1.x example, and what
  has no equivalent.

Everything in `RELEASE-NOTES-2.0.0.md` and `RELEASE-NOTES-2.0.0-beta.1.md` holds: what 2.0 promises, what is
experimental (the history and time travel, off by default), and the note on the first `stepChanges()`.

`@warfog/ravioli` (1.x) is not touched: its name, its versions and its `latest` tag on npm stay as they are. Ravioli 2.0
is a set of new names.
