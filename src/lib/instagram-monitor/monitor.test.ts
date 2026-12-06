import { afterEach, expect, test, vi } from 'vitest'
import { CHECK_INTERVAL_MS, startMonitoring } from './monitor'

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  send: vi.fn(),
  profiles: vi.fn(),
  pending: vi.fn(),
  updateEvent: vi.fn(),
  retryEvent: vi.fn(),
  updateProfile: vi.fn(),
  insertPost: vi.fn(),
  findPost: vi.fn(),
  createEvent: vi.fn()
}))

vi.mock('./profile', () => ({ fetchProfileAndPosts: mocks.fetch }))
vi.mock('../email/gmail', () => ({
  alertRecipient: () => 'alerts@example.com',
  GmailService: class {
    sendAlert = mocks.send
  }
}))
vi.mock('../db/prisma', () => {
  const prisma = {
    instagramProfile: { findMany: mocks.profiles, updateMany: mocks.updateProfile },
    instagramMedia: { createMany: mocks.insertPost, findUniqueOrThrow: mocks.findPost },
    monitoringEvent: { findMany: mocks.pending, update: mocks.updateEvent, updateMany: mocks.retryEvent, create: mocks.createEvent },
    $transaction: (run: (tx: unknown) => unknown) => run(prisma)
  }
  return { prisma }
})

afterEach(() => {
  const scheduler = globalThis as typeof globalThis & { instagramMonitoringTimer?: ReturnType<typeof setInterval> }
  delete scheduler.instagramMonitoringTimer
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('records an initial baseline, detects a new shortcode on the next cycle, and retries rejected Gmail alerts', async () => {
  vi.useFakeTimers()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const profile = { id: 'profile', username: 'example', monitoringStartedAt: new Date(), lastSuccessfulCheckAt: null as Date | null }
  const old = { id: 'old', type: 'post', url: 'https://www.instagram.com/p/old/', thumbnail: null }
  const latest = { id: 'new', type: 'reel', url: 'https://www.instagram.com/reel/new/', thumbnail: null }
  const event = {
    id: 'event', profile: { username: 'example' },
    media: { mediaType: 'REEL', permalink: latest.url }
  }

  mocks.profiles.mockImplementation(async () => [{ ...profile }])
  mocks.updateProfile.mockImplementation(async () => {
    profile.lastSuccessfulCheckAt = new Date()
    return { count: 1 }
  })
  mocks.fetch.mockResolvedValueOnce({ posts: [old] }).mockResolvedValue({ posts: [old, latest] })
  mocks.insertPost.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 })
    .mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 })
  mocks.findPost.mockResolvedValue({ id: 'media' })
  mocks.pending.mockResolvedValueOnce([]).mockResolvedValue([event])
  mocks.send.mockRejectedValueOnce(new Error('SMTP unavailable')).mockResolvedValue(undefined)
  mocks.updateEvent.mockResolvedValue({})
  mocks.retryEvent.mockResolvedValue({ count: 1 })

  startMonitoring()
  await vi.advanceTimersByTimeAsync(0)
  expect(mocks.fetch).toHaveBeenCalledTimes(1)
  expect(mocks.createEvent).toHaveBeenLastCalledWith({data: expect.objectContaining({eventType: 'BASELINE_RECORDED'})})
  expect(mocks.send).not.toHaveBeenCalled()

  await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS)
  expect(mocks.fetch).toHaveBeenCalledTimes(2)
  expect(mocks.createEvent.mock.calls.map(([event]) => event.data.eventType))
    .toEqual(['BASELINE_RECORDED', 'NEW_MEDIA_DETECTED', 'CHECK_COMPLETED'])
  expect(mocks.send).toHaveBeenCalledTimes(1)
  expect(mocks.updateEvent).toHaveBeenCalledTimes(1)
  expect(mocks.retryEvent).toHaveBeenCalledTimes(1)

  await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS)
  expect(mocks.createEvent.mock.calls.map(([event]) => event.data.eventType))
    .toEqual(['BASELINE_RECORDED', 'NEW_MEDIA_DETECTED', 'CHECK_COMPLETED', 'CHECK_COMPLETED'])
  expect(mocks.send).toHaveBeenLastCalledWith({
    username: 'example', type: 'reel', permalink: latest.url, recipient: 'alerts@example.com'
  })
  expect(mocks.updateEvent).toHaveBeenLastCalledWith({
    where: { id: 'event' }, data: expect.objectContaining({ notificationStatus: 'sent', notificationSentAt: expect.any(Date) })
  })

  mocks.fetch.mockRejectedValueOnce(new Error('Instagram unavailable'))
  mocks.pending.mockResolvedValueOnce([])
  await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS)
  expect(mocks.createEvent).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ eventType: 'CHECK_FAILED', detail: 'Instagram unavailable' })
  })
})
