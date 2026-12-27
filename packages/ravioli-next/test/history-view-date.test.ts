/**
 * Time travel and the views: the date of a flush is the position (spec/TIME-TRAVEL-VIEWS.md, TV5; test TV-T12). White box:
 * nothing public reads the date, so the feed of the adapter is spied on.
 */
import { timed } from './history-view-rig'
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

it('TV-T12 [TV5] each flush is dated [epoch, stepId] of the position, a step visited twice giving the same pair twice', async () => {
  const { f, errors } = timed(standard())
  const start = wireOf(f)
  // the premise: the spy sees the flush of the creation
  expect(mockDates.length).toBeGreaterThan(0)
  mockDates.length = 0
  await f.actions.setText(0, 'A')
  await f.actions.toggle(1)
  await f.actions.setTitle('t')
  f.rewindTo(1)
  f.fastForward()
  f.rewindTo(1)
  f.fastForward()
  f.restore(start)
  expect(mockDates).toEqual([[0, 1], [0, 2], [0, 3], [0, 1], [0, 3], [0, 1], [0, 3], [1, 0]])
  expect(errors).toEqual([])
})
