/**
 * Time travel and the views, lot 2: the dates across a fork (spec/TIME-TRAVEL-VIEWS.md, TV17; test TV-T52). White box, as
 * history-view-date.test.ts: nothing public reads the date, so the feed of the adapter is spied on. Red while `fork()` is
 * missing.
 */
import { arriving, settle, timed } from './history-view-rig'
import { quiet, standard, wireOf } from './view-rig'

const mockDates: unknown[] = []

jest.mock('@warfog/projections/owner', () => {
  const actual = jest.requireActual('@warfog/projections/owner')
  return {
    ...actual,
    attachContainer: (...args: unknown[]) => {
      const feed = actual.attachContainer(...args)
      const flush = feed.flush
      feed.flush = (date: unknown) => { mockDates.push(date); return flush(date) }
      return feed
    },
  }
})

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

async function threeSteps(f: any): Promise<void> {
  await f.actions.setText(0, 'A')
  await f.actions.toggle(1)
  await f.actions.setTitle('t')
}

it('TV-T52 [TV17] [Daniel-2] across forks and a restore each flush is dated [epoch, stepId] of the position', async () => {
  const { f, errors } = timed(standard())
  const start = wireOf(f)
  // the premise: the spy sees the flush of the creation
  expect(mockDates.length).toBeGreaterThan(0)
  mockDates.length = 0
  await threeSteps(f)
  f.rewindTo(1)
  f.fork()
  await f.actions.setTitle('x')
  f.rewindTo(0)
  f.fastForward()
  f.fork()
  f.restore(start)
  // the ninth, [2, 2], is the fork at the head
  expect(mockDates).toEqual([[0, 1], [0, 2], [0, 3], [0, 1], [1, 1], [1, 2], [1, 0], [1, 2], [2, 2], [3, 0]])
  expect(errors).toEqual([])
})

it('TV-T52 [TV17] [Daniel-1] when the arrival makes a step, the fork records one date, that of the step', async () => {
  const { f, errors } = timed(standard(), {}, arriving('setTitle', 'r'))
  await threeSteps(f)
  f.rewindTo(1)
  mockDates.length = 0
  f.fork()
  await settle()
  expect(mockDates).toEqual([[1, 2]])
  expect(errors).toEqual([])
})
