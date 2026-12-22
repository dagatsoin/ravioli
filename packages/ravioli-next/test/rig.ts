/**
 * The rig of the Ravioli 2.0 tests (spec/RAVIOLI-NEXT.md, "Tests: where they live"). The ONLY file that imports the
 * package ('../src', which does not exist yet: the tests are red by construction). It holds the `Player` model and the
 * `shop` factory of the worked example, an instance maker, a few acceptors that the example does not have, and the
 * accesses that are PROVISIONAL (the contract of the representation is not written): `instance.lastProposal`, the
 * option `journal` of `create`, `instance.model` (the Crafter root instance) and `instance.container` (the Crafter
 * container, for its batches, its step number and its observers). A test never reaches them otherwise.
 */
import {
  all, compose, createContainer, isRefusal, list, model, num, refuse, str,
} from '../src'

export { all, compose, createContainer, isRefusal, list, model, num, refuse, str }
export type {
  Acceptor, Group, List, Mutation, Proposal, ProposalOutcome, Reason, Refusal,
} from '../src'

export const Player = model('Player', { gold: num, capacity: num, inventory: list(str) })
export const Item = model('Item', { label: str })
export const Bag = model('Bag', { gold: num, items: list(Item) })
export const Duo = model('Duo', { a: Item, b: Item })

// ---- the proposals of the worked example ------------------------------------------------------------------
export const payTax = (rate: number): any[] => [{ type: 'payTax', payload: { rate } }]
export const buy = (item: string, price: number): any[] => [
  { type: 'pay', payload: { amount: price } },
  { type: 'store', payload: { item } },
]
export const pay = (amount: number): any => ({ type: 'pay', payload: { amount } })
export const store = (item: string): any => ({ type: 'store', payload: { item } })
export const tax = (rate: number): any => ({ type: 'payTax', payload: { rate } })

/** What the acceptors were asked, to see what was (not) called. */
export interface Calls { storeCondition: number; storeMutator: number; mutatorOfProbe: number }

export interface ShopOptions {
  /** `store` written without condition, its mutator refusing by return (the variant of the worked example) */
  storeInMutator?: boolean
}

/** The `shop` factory of the worked example, with the extra acceptors the tests need. */
export function makeShop(calls: Calls, options: ShopOptions = {}): any {
  const base: any = createContainer(Player)
    .addAcceptor('payTax', {
      mutator: (m: any, { rate }: { rate: number }) => { m.gold -= Math.round(m.gold * rate) },
    })
    .addAcceptor('pay', {
      condition: (m: any, { amount }: { amount: number }) => m.gold >= amount || refuse('GOLD_SHORT'),
      mutator: (m: any, { amount }: { amount: number }) => { m.gold -= amount },
    })
  const withStore = options.storeInMutator === true
    ? base.addAcceptor('store', {
      mutator: (m: any, { item }: { item: string }) => {
        calls.storeMutator++
        m.inventory.push(item)
        if (m.inventory.length > m.capacity) return refuse('INVENTORY_FULL')
      },
    })
    : base.addAcceptor('store', {
      condition: (m: any) => { calls.storeCondition++; return m.inventory.length < m.capacity || refuse('INVENTORY_FULL') },
      mutator: (m: any, { item }: { item: string }) => { calls.storeMutator++; m.inventory.push(item) },
    })
  return withStore
    // `cond`: the condition answers `result` as it is; `mut`: the mutator returns `result` as it is, after one write.
    // A refusal is not data: the payload says `{ refuse: true, reason? }` and the acceptor builds the refusal itself.
    .addAcceptor('cond', {
      condition: (_m: any, p: any) => (p.refuse === true ? ('reason' in p ? refuse(p.reason) : refuse()) : p.result),
      mutator: (m: any) => { calls.mutatorOfProbe++; m.gold += 1 },
    })
    .addAcceptor('mut', {
      mutator: (m: any, p: any) => { m.gold += 1; return p.refuse === true ? ('reason' in p ? refuse(p.reason) : refuse()) : p.result },
    })
    // faults
    .addAcceptor('boom', { mutator: (m: any) => { m.gold += 1; throw new Error('boom') } })
    .addAcceptor('boomCondition', { condition: () => { throw new Error('boom in condition') }, mutator: () => undefined })
    // a refused write, caught and let go (a fault, N21), or caught and turned into a refusal (N22)
    .addAcceptor('caught', { mutator: (m: any) => { try { m.gold = 'x' } catch (e) { /* caught */ } } })
    .addAcceptor('caughtRefused', { mutator: (m: any) => { try { m.gold = 'x' } catch (e) { return refuse('BAD_WRITE') } } })
    // `refuse` called and not returned (N18)
    .addAcceptor('refuseNotReturned', { mutator: (m: any) => { m.gold += 1; refuse('IGNORED') } })
    // the actions: `raw` presents what it is given, as it is (so that a test writes the proposal itself)
    .addActions({
      raw: (...items: any[]) => items,
      rawGroup: (group: any) => group,
      buyTaxedLoose: (item: string, price: number) => compose(payTax(0.1), buy(item, price)),
      buyTaxedAtomic: (item: string, price: number) => all(payTax(0.1), buy(item, price)),
      buyAfterTax: (item: string, price: number) => compose(payTax(0.1), all(buy(item, price))),
    })
}

export interface Rig {
  instance: any
  calls: Calls
  journal: any[]
  batches: any[]
  /** the model, read */
  gold(): number
  inventory(): string[]
  /** the step number (the batch number of the Crafter container) */
  step(): number
  /** the last outcome published (provisional name: `lastProposal`) */
  outcome(): any
  /** runs of an observer of `gold` */
  goldRuns(): number
  /** presents a proposal as it is */
  present(...items: any[]): void
  actions: any
}

export function player(
  init: { gold: number; capacity: number; inventory: string[] },
  options: ShopOptions & { origin?: string; noJournal?: boolean } = {},
): Rig {
  const calls: Calls = { storeCondition: 0, storeMutator: 0, mutatorOfProbe: 0 }
  const journal: any[] = []
  const shop = makeShop(calls, options)
  const instance = shop.create(init, {
    ...(options.noJournal ? {} : { journal: (o: any) => { journal.push(o) } }),
    ...(options.origin ? { origin: options.origin } : {}),
  })
  const batches: any[] = []
  instance.container.subscribe((b: any) => batches.push(b))
  let runs = 0
  instance.container.autorun(() => { runs++; void instance.model.gold })
  return {
    instance, calls, journal, batches,
    gold: () => instance.model.gold,
    inventory: () => instance.model.inventory.toArray(),
    step: () => instance.container.batchId,
    outcome: () => instance.lastProposal,
    goldRuns: () => runs,
    present: (...items: any[]) => { instance.actions.raw(...items) },
    actions: instance.actions,
  }
}

/**
 * The Crafter container the engine kept (RAVIOLI-NEXT.md, "2.0.0-alpha.2", A2-F1 and the list of tests): `instance.container`
 * is a read facade, so a test that has to write through the container (a transaction that Ravioli did not open, a batch
 * applied to the instance, the held step) reaches the raw one here. THE one place of the tests that knows a private name of
 * the engine. The contract does not name the field: the name chosen is `raw`, so the engine keeps its Crafter container
 * in a private field `raw` (no member is added to the public code for this helper). Until the code of the lot exists the
 * field is absent and the tests that use this helper fail on it.
 */
export const rawContainer = (instance: any): any => instance.raw

// ---- provisional accesses for an instance made by a test itself (the builder tests) -------------------------------
export const goldOf = (instance: any): number => instance.model.gold
export const inventoryOf = (instance: any): string[] => instance.model.inventory.toArray()
export const outcomeOf = (instance: any): any => instance.lastProposal
export const presentTo = (instance: any, ...items: any[]): void => { instance.actions.raw(...items) }
/** A base piece with one acceptor and the `raw` action, to be extended by the builder tests. */
export const piece = (): any =>
  createContainer(Player)
    .addAcceptor('payTax', { mutator: (m: any, { rate }: { rate: number }) => { m.gold -= Math.round(m.gold * rate) } })
    .addActions({ raw: (...items: any[]) => items })
export const startOf = (): { gold: number; capacity: number; inventory: string[] } => ({ gold: 100, capacity: 2, inventory: [] })

// ---- a model with nodes: ids, batches and the commit checks ------------------------------------------------
export interface BagRig { instance: any; batches: any[]; labels(): string[]; outcome(): any; ids(): string[] }

const bagShop = (current: { instance: any }): any =>
  createContainer(Bag)
    .addAcceptor('add', {
      // a node is created through the Crafter container of the instance (provisional access)
      mutator: (m: any, { label }: { label: string }) => { m.items.push(current.instance.container.create(Item, { label })) },
    })
    .addAcceptor('never', { condition: () => refuse('NEVER'), mutator: () => undefined })
    .addActions({ raw: (...items: any[]) => items })

export function bag(origin = 'p'): BagRig {
  const current: { instance: any } = { instance: null }
  const instance = bagShop(current).create({ gold: 0, items: [] }, { origin })
  current.instance = instance
  const batches: any[] = []
  instance.container.subscribe((b: any) => batches.push(b))
  return {
    instance, batches,
    labels: () => instance.model.items.toArray().map((i: any) => i.label),
    outcome: () => instance.lastProposal,
    ids: () => instance.model.items.toArray().map((i: any) => instance.idOf(i)),
  }
}

/** A model with two required node fields, and an acceptor that moves one of them over the other (a commit check at the end). */
export function duo(): any {
  const instance = createContainer(Duo)
    .addAcceptor('vacate', { mutator: (m: any) => { m.a = m.b } })
    .addActions({ raw: (...items: any[]) => items })
    .create({ a: { label: 'a' }, b: { label: 'b' } })
  return instance
}
