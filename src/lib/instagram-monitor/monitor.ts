import { prisma } from '../db/prisma'
import { alertRecipient, GmailService } from '../email/gmail'
import { fetchProfileAndPosts } from './profile'
import type { MediaItem } from './instagram-media'

export const CHECK_INTERVAL_MS = 5 * 60 * 1000

export function postRecords(posts: MediaItem[]) {
  return posts.map(post => ({
    externalMediaId: post.id,
    permalink: post.url,
    mediaType: post.type.toUpperCase(),
    thumbnailUrl: post.thumbnail
  }))
}

async function checkProfiles() {
  const profiles = await prisma.instagramProfile.findMany({
    where: { monitoringEnabled: true },
    select: { id: true, username: true, monitoringStartedAt: true, lastSuccessfulCheckAt: true }
  })

  for (const profile of profiles) {
    const activeRun = { id: profile.id, monitoringEnabled: true, monitoringStartedAt: profile.monitoringStartedAt }
    try {
      const { posts } = await fetchProfileAndPosts(profile.username.toLowerCase())
      await prisma.$transaction(async tx => {
        const checkedAt = new Date()
        const updated = await tx.instagramProfile.updateMany({
          where: activeRun,
          data: { lastCheckedAt: checkedAt, lastSuccessfulCheckAt: checkedAt, lastError: null }
        })
        if (!updated.count) return

        let newPosts = 0
        for (const data of postRecords(posts)) {
          const inserted = await tx.instagramMedia.createMany({
            data: { profileId: profile.id, ...data },
            skipDuplicates: true
          })
          if (!inserted.count || !profile.lastSuccessfulCheckAt) continue
          const media = await tx.instagramMedia.findUniqueOrThrow({
            where: { profileId_externalMediaId: { profileId: profile.id, externalMediaId: data.externalMediaId } },
            select: { id: true }
          })
          await tx.monitoringEvent.create({
            data: { profileId: profile.id, mediaId: media.id, eventType: 'NEW_MEDIA_DETECTED', detectedAt: checkedAt }
          })
          newPosts++
        }
        await tx.monitoringEvent.create({
          data: {
            profileId: profile.id,
            eventType: profile.lastSuccessfulCheckAt ? 'CHECK_COMPLETED' : 'BASELINE_RECORDED',
            notificationStatus: 'not_applicable',
            detectedAt: checkedAt,
            detail: profile.lastSuccessfulCheckAt
              ? (newPosts ? newPosts + (newPosts === 1 ? ' new post or reel' : ' new posts or reels') : 'No new posts or reels')
              : posts.length + ' visible posts and reels recorded'
          }
        })
      }, { timeout: 30_000 })
    } catch (error) {
      console.error('Instagram check failed for @' + profile.username, error)
      const checkedAt = new Date()
      const detail = error instanceof Error ? error.message.split('\n')[0].slice(0, 300) : 'Instagram check failed'
      await prisma.$transaction(async tx => {
        const updated = await tx.instagramProfile.updateMany({
          where: activeRun,
          data: { lastCheckedAt: checkedAt, lastError: detail }
        })
        if (updated.count) await tx.monitoringEvent.create({
          data: { profileId: profile.id, eventType: 'CHECK_FAILED', detectedAt: checkedAt, detail, notificationStatus: 'not_applicable' }
        })
      })
    }
  }
}

async function sendPendingAlerts() {
  const events = await prisma.monitoringEvent.findMany({
    where: { notificationStatus: 'pending', eventType: 'NEW_MEDIA_DETECTED', mediaId: { not: null } },
    include: { media: true, profile: { select: { username: true } } },
    orderBy: { detectedAt: 'asc' },
    take: 100
  })

  for (const event of events) {
    if (!event.media) continue
    const recipient = alertRecipient()
    try {
      await prisma.monitoringEvent.update({
        where: { id: event.id },
        data: { notificationAttemptedAt: new Date(), notificationRecipient: recipient }
      })
      await new GmailService().sendAlert({
        username: event.profile.username,
        permalink: event.media.permalink,
        type: event.media.mediaType.toLowerCase(),
        recipient
      })
      await prisma.monitoringEvent.update({
        where: { id: event.id },
        data: { notificationStatus: 'sent', notificationSentAt: new Date(), detail: null }
      })
    } catch (error) {
      console.error('Gmail alert remains pending for @' + event.profile.username, error)
      await prisma.monitoringEvent.updateMany({
        where: { id: event.id, notificationStatus: 'pending' },
        data: { detail: recipient ? 'Gmail delivery attempt failed. An automatic retry is pending.' : 'Configure the Gmail alert recipient to enable delivery.' }
      })
      break
    }
  }
}

const scheduler = globalThis as typeof globalThis & { instagramMonitoringTimer?: ReturnType<typeof setInterval> }

export function startMonitoring() {
  if (scheduler.instagramMonitoringTimer) return
  let running = false
  async function run() {
    if (running) return
    running = true
    try {
      await checkProfiles()
    } catch (error) {
      console.error('Instagram monitoring cycle failed', error)
    }
    try {
      await sendPendingAlerts()
    } catch (error) {
      console.error('Gmail alert cycle failed', error)
    } finally {
      running = false
    }
  }
  scheduler.instagramMonitoringTimer = setInterval(() => void run(), CHECK_INTERVAL_MS)
  scheduler.instagramMonitoringTimer.unref()
  void run()
}
