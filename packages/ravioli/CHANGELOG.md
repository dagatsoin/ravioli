# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## [1.9.0-beta.0](https://github.com/dagatsoin/ravioli/compare/v1.8.0...v1.9.0-beta.0) (2026-12-14)

A pre-release, not published: a step costs about 0.5 s on a model of 50 000 nodes (a few ms in
1.8.0), too slow for retrospecification, which takes many steps. 1.9.0 waits for a study of the
cost of a step.


### Features

* a field which holds undefined is a field which is absent ([c5e72c6](https://github.com/dagatsoin/ravioli/commit/c5e72c6d4e5e0fe075b74f3fa435006257c21a41))
* a proposal which changes nothing is not a step — attempt.changed ([4e62f0c](https://github.com/dagatsoin/ravioli/commit/4e62f0c0f2b9d3bf8a9fc2546d50f539030ae586))
* a regex and an error are typed values, with the conversions of the JavaScript profile ([caccbe4](https://github.com/dagatsoin/ravioli/commit/caccbe488dae40df07b78188cc41c1babfcb8540))
* a step in two phases, a draft then the report of what differs ([0b48bfa](https://github.com/dagatsoin/ravioli/commit/0b48bfa5a8f3592fbad77a0cbe75ce226bc910b0))
* an order of keys or members, or the sign of a zero, alone changes nothing ([0e630a7](https://github.com/dagatsoin/ravioli/commit/0e630a76f6e13a5f00362b9454c9bd89468edccd))
* **core:** addExclusion, control states which are never true together ([abfa9bd](https://github.com/dagatsoin/ravioli/commit/abfa9bd5eeba3395caeffc1ab7940845e1deb185))
* lastProposal, what became of the last proposal; attempt as in 1.8.0 ([e2a47ae](https://github.com/dagatsoin/ravioli/commit/e2a47ae7be6afc6783f9769e2bdc83e03d3b4d5d))
* orderedPaths, a path which names no Map nor Set is said at creation ([6e40782](https://github.com/dagatsoin/ravioli/commit/6e4078239703ee470ad36703ec088c3b2055efd4))
* orderedPaths, and RegExp and Error compared by what tells them apart ([284cbe1](https://github.com/dagatsoin/ravioli/commit/284cbe170b6a9b7bac3c005573d004e307320b09))


### Bug Fixes

* a node of the model given in the payload is found in the draft ([88760a2](https://github.com/dagatsoin/ravioli/commit/88760a2492d4c2120a4d456778cd2fb2b10ce9c7))
* a sparse array keeps its holes, and a setter of a computed value runs on the draft ([037138b](https://github.com/dagatsoin/ravioli/commit/037138bb3731c269745cf2e40f6db2e9c4edbcbe))
* an instance of a class MobX does not observe is shared, never copied ([c65bff1](https://github.com/dagatsoin/ravioli/commit/c65bff1dcca00d80830a84471a2aba1a53b3cc2f))
* **core:** a broken exclusion writes nothing, checked on the draft before the report ([15ffa55](https://github.com/dagatsoin/ravioli/commit/15ffa55cdd1c674a9a83761cc9c7c7c400725e0f))
* the draft and the report with the production build of MobX ([14cbe11](https://github.com/dagatsoin/ravioli/commit/14cbe1193cc366cef05b7a825473561261e79431))

## [1.8.0](https://github.com/dagatsoin/ravioli/compare/v1.7.0...v1.8.0) (2026-11-19)


### Features

* a container is locked while a rollback or a reset lands ([6386a1f](https://github.com/dagatsoin/ravioli/commit/6386a1fbdbde9167eeea54d410fa4912809a8271))
* a container is locked while a step is taken back ([4ee9b81](https://github.com/dagatsoin/ravioli/commit/4ee9b8107916d5008bc04f68e96bd85bd6262e27))
* a step reaction receives the patches of its step ([da84d10](https://github.com/dagatsoin/ravioli/commit/da84d10d82cd33d814ec878d14f05711c071ca03))
* a step whose awaited reaction fails is taken back ([2a3564c](https://github.com/dagatsoin/ravioli/commit/2a3564c3b9465b81d479656bd95809f9bbfc30d8))
* attempt tells each author what became of their action ([94c7c88](https://github.com/dagatsoin/ravioli/commit/94c7c887857b52f111ccc370061a6eb9147aa259))
* attempt.stepId, the step id an attempt was made against — attemptedAt is deprecated ([75f3fba](https://github.com/dagatsoin/ravioli/commit/75f3fbaf3be60eb78bbe8cf6e66e91223dd455fd))
* awaited, the step reaction the next step waits for — awaitAsync is deprecated ([444ee23](https://github.com/dagatsoin/ravioli/commit/444ee23b2b4596b85bb57509d4bef477ee6b5b62))
* Container, its representation, restore, and reset(data) ([f4b6caf](https://github.com/dagatsoin/ravioli/commit/f4b6caffed1f9465e14fbc34a1d96e387b9d9913))
* ContainerFactory, addControlState, setRepresentation, setStaticRepresentation ([149e7d5](https://github.com/dagatsoin/ravioli/commit/149e7d5243d4f0db4f8002ab2e2e45f3184c7d0a))
* ControlStatePredicate, ActionDeclarations, ActionDeclaration, ActionOptions ([0913d1f](https://github.com/dagatsoin/ravioli/commit/0913d1f6f665017cd5a5d5d0dc8a15b28729fe5c))
* ReasonCode, the codes of a reason — RejectionCode is deprecated ([59c1019](https://github.com/dagatsoin/ravioli/commit/59c1019e996506a59288dbe453d7bb1fdbf418ab))


### Bug Fixes

* a cancelable action dropped by a jump says why ([ee729c1](https://github.com/dagatsoin/ravioli/commit/ee729c14538e5273c4d1febfc456581e538c7086))
* a field given by Object.defineProperty to an object with a proxy is counted ([cbb4d0e](https://github.com/dagatsoin/ravioli/commit/cbb4d0e3f555129e0ee014d5b69f5dcf5dede726))
* a write somebody else makes while a step is taken back keeps it standing ([8e98854](https://github.com/dagatsoin/ravioli/commit/8e988544be93dff87cafccf3980f344d8d4a0d1e))
* an action called then is not put on attempt ([e169497](https://github.com/dagatsoin/ravioli/commit/e169497ece5e561be2eff5e73ab3a6ed063bc93e))
* an action can be called prototype again ([1df8c54](https://github.com/dagatsoin/ravioli/commit/1df8c54053d4bb4d1789102de0caa1e069394fd4))
* an awaited reaction which hands back a thenable is awaited ([5c94bad](https://github.com/dagatsoin/ravioli/commit/5c94bad4552bb0a871b162a83e9a4af3850d36c4))
* attempt.x is the action actions.x is ([299f42e](https://github.com/dagatsoin/ravioli/commit/299f42eafec7389437b10c69b7fb9beafaad93cb))
* every action which waits behind a step gets a step of its own ([0200e92](https://github.com/dagatsoin/ravioli/commit/0200e92044b71d5dc1c9a444a61787cd8e2ddbd2))
* no reaction is skipped when a one shot reaction ends meanwhile ([04be729](https://github.com/dagatsoin/ravioli/commit/04be729e07ccd877a5e1993c113093a1c6500272))
* rollback and reset are called, not read ([e0536f3](https://github.com/dagatsoin/ravioli/commit/e0536f389ccbee4d22547267570fd43ee52d9ede))
* the last attempt of a step is the step's, whoever was refused meanwhile ([d02f2ef](https://github.com/dagatsoin/ravioli/commit/d02f2eff0cfc59608ce933a96681ec8f32742ca9))

## [1.7.0](https://github.com/dagatsoin/ravioli/compare/v1.6.0...v1.7.0) (2026-08-28)


### Features

* rejection reporting, rollback and reset ([8d59fe9](https://github.com/dagatsoin/ravioli/commit/8d59fe9c0676c0c72e253029bff22ac7bae62f79))


### Bug Fixes

* a failing step reaction no longer closes the container ([5a35c1a](https://github.com/dagatsoin/ravioli/commit/5a35c1a317d42698a9d316139decabe571062a26))
* control state predicate tree ([7c4fc48](https://github.com/dagatsoin/ravioli/commit/7c4fc48ce8714789f4e44386489741a739a6ea24))

## [1.6.0](https://github.com/dagatsoin/ravioli/compare/v1.5.1...v1.6.0) (2026-08-24)


### Features

* reaction can compose actions ([c0fdc5a](https://github.com/dagatsoin/ravioli/commit/c0fdc5a4d8bd85a0111b21999193fbeff83f04f5))

### [1.5.1](https://github.com/dagatsoin/ravioli/compare/v1.5.0...v1.5.1) (2026-01-23)


### Bug Fixes

* setting stepId outside transaction ([4d2f3a4](https://github.com/dagatsoin/ravioli/commit/4d2f3a4529c468c5a7fc1003f478109e83a1f38b))

## [1.3.0-beta.15](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.14...v1.3.0-beta.15) (2025-03-14)

## [1.3.0-beta.14](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.13...v1.3.0-beta.14) (2023-06-26)

## [1.5.0](https://github.com/dagatsoin/ravioli/compare/v1.4.0...v1.5.0) (2026-01-22)


### Features

* add initialStepId option for container hydration ([ffb7446](https://github.com/dagatsoin/ravioli/commit/ffb7446161bb8b20a456443f8f7a4107bdb3d6f3))

## [1.3.0](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.13...v1.3.0) (2025-12-09)


### Bug Fixes

* all reactions are not run ([5882dc3](https://github.com/dagatsoin/ravioli/commit/5882dc3f7bca3537ad647b6a9f15b47afa44c537))
* control state types are lost after adding a mutation or action ([91c6d3e](https://github.com/dagatsoin/ravioli/commit/91c6d3ea75d24929be93794ce9f3710b62478c7c))
* reaction does not run at instance creation ([78c8769](https://github.com/dagatsoin/ravioli/commit/78c8769588b24891d6a0ad1ed521e3832d3f7ab5))

## [1.3.0-beta.15](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.13...v1.3.0-beta.15) (2025-03-14)


### Bug Fixes

* all reactions are not run ([5882dc3](https://github.com/dagatsoin/ravioli/commit/5882dc3f7bca3537ad647b6a9f15b47afa44c537))
* control state types are lost after adding a mutation or action ([91c6d3e](https://github.com/dagatsoin/ravioli/commit/91c6d3ea75d24929be93794ce9f3710b62478c7c))
* reaction does not run at instance creation ([78c8769](https://github.com/dagatsoin/ravioli/commit/78c8769588b24891d6a0ad1ed521e3832d3f7ab5))

## [1.3.0-beta.14](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.13...v1.3.0-beta.14) (2023-06-26)


### Bug Fixes

* all reactions are not run ([5882dc3](https://github.com/dagatsoin/ravioli/commit/5882dc3f7bca3537ad647b6a9f15b47afa44c537))

## [1.3.0-beta.13](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.11...v1.3.0-beta.13) (2022-11-07)


### Bug Fixes

* reactions are reran on same step ([65e1f7a](https://github.com/dagatsoin/ravioli/commit/65e1f7af0fe306e583395adabb35b21d523b4018))

## [1.3.0-beta.11](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.6...v1.3.0-beta.11) (2022-09-12)


### Features

* add Mutations type for typing purpose ([58a3454](https://github.com/dagatsoin/ravioli/commit/58a3454bdc46eb62a2ae7a9342a55615a5ada759))
* add static transformation ([776ad67](https://github.com/dagatsoin/ravioli/commit/776ad6770079df7b5b3c2cde8a0aed006cdc8c3a))
* inject actions in static transformer ([630223f](https://github.com/dagatsoin/ravioli/commit/630223f48e241c1a89c695cf0c55b73bfadbd3bd))

## [1.3.0-beta.10](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.6...v1.3.0-beta.10) (2022-08-26)


### Features

* add Mutations type for typing purpose ([58a3454](https://github.com/dagatsoin/ravioli/commit/58a3454bdc46eb62a2ae7a9342a55615a5ada759))
* add static transformation ([776ad67](https://github.com/dagatsoin/ravioli/commit/776ad6770079df7b5b3c2cde8a0aed006cdc8c3a))
* inject actions in static transformer ([630223f](https://github.com/dagatsoin/ravioli/commit/630223f48e241c1a89c695cf0c55b73bfadbd3bd))

## [1.3.0-beta.8](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.6...v1.3.0-beta.8) (2022-08-26)


### Features

* add Mutations type for typing purpose ([58a3454](https://github.com/dagatsoin/ravioli/commit/58a3454bdc46eb62a2ae7a9342a55615a5ada759))
* add static transformation ([776ad67](https://github.com/dagatsoin/ravioli/commit/776ad6770079df7b5b3c2cde8a0aed006cdc8c3a))

## [1.3.0-beta.7](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.6...v1.3.0-beta.7) (2022-08-25)


### Features

* add Mutations type for typing purpose ([58a3454](https://github.com/dagatsoin/ravioli/commit/58a3454bdc46eb62a2ae7a9342a55615a5ada759))

## [1.3.0-beta.6](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.5...v1.3.0-beta.6) (2022-07-19)


### Bug Fixes

* missing argument ([9478af0](https://github.com/dagatsoin/ravioli/commit/9478af02091033b7e22e584fcdb96c48e505aeff))

## [1.3.0-beta.5](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.4...v1.3.0-beta.5) (2022-07-06)

## [1.3.0-beta.4](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.3...v1.3.0-beta.4) (2022-07-06)

## [1.3.0-beta.3](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.2...v1.3.0-beta.3) (2022-07-06)

## [1.3.0-beta.2](https://github.com/dagatsoin/ravioli/compare/v1.3.0-beta.1...v1.3.0-beta.2) (2022-07-06)


### Bug Fixes

* reactivity ([b3e48a6](https://github.com/dagatsoin/ravioli/commit/b3e48a62b53d933fbb7a995c98fb3ef81592c06f))
* step nonce is not update ([43d60f1](https://github.com/dagatsoin/ravioli/commit/43d60f1ef87bb872f5dabfe51b52200774ca8d74))

## [1.3.0-beta.1](https://github.com/dagatsoin/ravioli/compare/v1.2.4...v1.3.0-beta.1) (2022-07-05)


### Features

* container is now instanciable ([2bc3328](https://github.com/dagatsoin/ravioli/commit/2bc3328937c5f6d758a472797fdd56b95f376d87))
* mutation condition receices the model data ([0f28632](https://github.com/dagatsoin/ravioli/commit/0f2863211dfa3b5bcb14def924a88165f8f1e799))
* transformer now has access to control states ([7daf32e](https://github.com/dagatsoin/ravioli/commit/7daf32e1b9a8dc800960ba2660d920c34e01d7c0))

## [1.2.4](https://github.com/dagatsoin/ravioli/compare/v1.2.3...v1.2.4) (2020-04-06)

**Note:** Version bump only for package ravioli





## [1.2.3](https://github.com/dagatsoin/ravioli/compare/v1.2.2...v1.2.3) (2020-04-06)


### Bug Fixes

* **ravioli:** action shortcut ([f4b8556](https://github.com/dagatsoin/ravioli/commit/f4b85569398d8e3f3c47372d10b3cb21c6edac88))





## [1.2.2](https://github.com/dagatsoin/ravioli/compare/v1.2.1...v1.2.2) (2020-04-06)


### Bug Fixes

* **crafter:** computeds read notification in cross context ([33767c8](https://github.com/dagatsoin/ravioli/commit/33767c879b42cd97aa3561ab9ae221563d6d2f5e))
* **crafter-react:** fix test suite startup ([84d29df](https://github.com/dagatsoin/ravioli/commit/84d29df1f4983a7ea01b38f3a0acc2d47dd204c7))





## [1.2.1](https://github.com/dagatsoin/ravioli/compare/v1.2.0...v1.2.1) (2020-04-02)


### Bug Fixes

* **ravioli:** bump crafter version ([e2349b3](https://github.com/dagatsoin/ravioli/commit/e2349b38e0db40c2ff7ace5f32edd26981835a25))





# 1.2.0 (2020-04-02)


### Bug Fixes

* boxed representation reactivity ([aaeb152](https://github.com/dagatsoin/ravioli/commit/aaeb15202ed1e96a028d89d1ee4cc08b0394fb05))
* **ravioli:** fix lint erros due to previous enabled strict mode ([1af9383](https://github.com/dagatsoin/ravioli/commit/1af93834d1071bf7fe15f3eb2b4972781bbbb81d))
* non explicit imports ([cc3d670](https://github.com/dagatsoin/ravioli/commit/cc3d67078a01c0432de848a5817e5d3a1f768dfc))


### Code Refactoring

* rename crafter package to @warfog/crafter ([06701b0](https://github.com/dagatsoin/ravioli/commit/06701b0564357d9b518ee19878c4ac4a992e2ce5))


### Features

* **example:** Add a RPG example ([8685d2b](https://github.com/dagatsoin/ravioli/commit/8685d2b99c053a52bcdcee9c71de2d3493920ad1))
* **ravioli:** Pass state in stepReaction effect ([50d2908](https://github.com/dagatsoin/ravioli/commit/50d290838c1f351338b139ae36e39cccdb80f998))
* **ravioli:** Support non observable representation ([16b247f](https://github.com/dagatsoin/ravioli/commit/16b247f6f26b789ce925aeed32441962d5cc339c))


### BREAKING CHANGES

* `ComputedOptions.isObservable` becomes `ComputedOptions.isBoxed` and their value must be reversed (false -> true)
* `createTransfomer` 2nd argument is true when value object will be boxed
* renamed package crafter to @warfog/crafter





# [1.1.0](https://github.com/dagatsoin/ravioli/compare/v1.0.0...v1.1.0) (2020-03-31)


### Bug Fixes

* **ravioli:** fix lint erros due to previous enabled strict mode ([1af9383](https://github.com/dagatsoin/ravioli/commit/1af93834d1071bf7fe15f3eb2b4972781bbbb81d))


### Features

* **ravioli:** Pass state in stepReaction effect ([50d2908](https://github.com/dagatsoin/ravioli/commit/50d290838c1f351338b139ae36e39cccdb80f998))
* **ravioli:** Support non observable representation ([16b247f](https://github.com/dagatsoin/ravioli/commit/16b247f6f26b789ce925aeed32441962d5cc339c))





# 1.0.0 (2020-03-30)


### Bug Fixes

* non explicit imports ([cc3d670](https://github.com/dagatsoin/ravioli/commit/cc3d67078a01c0432de848a5817e5d3a1f768dfc))


### Code Refactoring

* rename crafter package to @warfog/crafter ([06701b0](https://github.com/dagatsoin/ravioli/commit/06701b0564357d9b518ee19878c4ac4a992e2ce5))


### Features

* **example:** Add a RPG example ([8685d2b](https://github.com/dagatsoin/ravioli/commit/8685d2b99c053a52bcdcee9c71de2d3493920ad1))


### BREAKING CHANGES

* renamed package crafter to @warfog/crafter
