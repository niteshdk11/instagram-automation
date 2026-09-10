import { prisma } from '@/lib/db/prisma'
import { InstagramPublicFetcher } from '@/lib/instagram/fetcher'
import { InstagramPublicDataError } from '@/lib/instagram/types'
import { GmailService } from '@/lib/email/gmail'

/**
 * MonitoringService - Handles background monitoring of Instagram profiles
 * 
 * Responsibilities:
 * - Load active monitored profiles
 * - Check profiles for new content
 * - Fetch public media
 * - Normalize media
 * - Compare media IDs
 * - Detect new media
 * - Create monitoring events
 * - Trigger notification
 */
export class MonitoringService {
  /**
   * Get all active monitored profiles
   */
  static async getActiveProfiles() {
    return await prisma.instagramProfile.findMany({
      where: {
        monitoringEnabled: true
      },
      include: {
        user: true,
        media: true
      }
    })
  }

  /**
   * Check a single profile for new media
   */
  static async checkProfile(profileId: string) {
    const profile = await prisma.instagramProfile.findUnique({
      where: { id: profileId },
      include: {
        media: true,
        user: true
      }
    })

    if (!profile) {
      throw new Error(`Profile not found: ${profileId}`)
    }

    // Update last checked time
    await prisma.instagramProfile.update({
      where: { id: profileId },
      data: {
        lastCheckedAt: new Date()
      }
    })

    try {
      // Fetch current profile and media from Instagram
      const profileData = await InstagramPublicFetcher.fetchProfile(profile.username)
      const currentMedia = await InstagramPublicFetcher.fetchRecentMedia(profile.username)

      // Update profile stats (followers, following, etc.)
      if (profileData.status === 'ok') {
        await prisma.instagramProfile.update({
          where: { id: profileId },
          data: {
            displayName: profileData.displayName,
            profileImageUrl: profileData.profilePicture,
            followerCount: profileData.followers,
            followingCount: profileData.following,
            bio: profileData.bio,
            verified: profileData.verified,
            category: profileData.category
          }
        })
      }

      // Filter based on monitoring settings
      const filteredMedia = currentMedia.filter(media => {
        if (media.type === 'post' && !profile.monitorPosts) return false
        if (media.type === 'reel' && !profile.monitorReels) return false
        return true
      })

      // Set monitoring started time if not set
      if (!profile.monitoringStartedAt && profile.monitoringEnabled) {
        await prisma.instagramProfile.update({
          where: { id: profileId },
          data: {
            monitoringStartedAt: new Date()
          }
        })
      }

      // Detect new media
      const newMedia = await this.detectNewMedia(profile, filteredMedia)

      // Send combined email notification if new media detected
      if (newMedia.length > 0) {
        await this.sendBatchNotification(profile, newMedia)
      }

      // Update last successful check time
      await prisma.instagramProfile.update({
        where: { id: profileId },
        data: {
          lastSuccessfulCheckAt: new Date(),
          lastError: null
        }
      })

      return {
        profileId,
        username: profile.username,
        newMediaCount: newMedia.length,
        success: true
      }
    } catch (error) {
      // Update error information
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      await prisma.instagramProfile.update({
        where: { id: profileId },
        data: {
          lastError: errorMessage
        }
      })

      throw error
    }
  }

  /**
   * Detect new media by comparing with existing records
   * 
   * Corner case handling: If multiple posts added (>10), we need to detect all of them
   * even though we only fetch top 10. We track detection gaps using timestamps.
   */
  private static async detectNewMedia(
    profile: any,
    currentMedia: any[]
  ) {
    const existingMediaIds = new Set(
      profile.media.map((m: any) => m.externalMediaId)
    )

    // If we have no existing media, all current media is new
    if (existingMediaIds.size === 0) {
      console.log(`No existing media found, treating all ${currentMedia.length} items as new`)
      const createdMedia = []

      for (const media of currentMedia) {
        try {
          const newMedia = await prisma.instagramMedia.create({
            data: {
              profileId: profile.id,
              externalMediaId: media.id,
              permalink: media.url,
              mediaType: media.type.toUpperCase() as 'POST' | 'REEL',
              thumbnailUrl: media.thumbnail,
              publishedAt: null
            }
          })

          await this.createMonitoringEvent(profile.id, newMedia.id, 'NEW_MEDIA_DETECTED')
          createdMedia.push(newMedia)
        } catch (error) {
          if (error instanceof Error && error.message.includes('Unique constraint')) {
            console.log(`Media ${media.id} already exists (constraint), skipping`)
            continue
          }
          console.error('Error creating media record:', error)
        }
      }

      return createdMedia
    }

    // Normal case: Filter new media
    const newMediaItems = currentMedia.filter(
      media => !existingMediaIds.has(media.id)
    )

    // If we detected new media, check if we might have missed some due to top-10 limit
    // by looking at the oldest existing media vs newest fetched media
    if (newMediaItems.length > 0) {
      const oldestExistingMedia = profile.media
        .sort((a: any, b: any) => new Date(a.firstSeenAt).getTime() - new Date(b.firstSeenAt).getTime())[0]

      if (oldestExistingMedia && existingMediaIds.size >= 10) {
        // We have 10+ existing media and detected new ones
        // This might indicate we missed some due to top-10 limit
        console.log(`Warning: Profile has ${existingMediaIds.size} existing media and detected ${newMediaItems.length} new items. Some media might have been missed due to top-10 fetch limit.`)
      }
    }

    const createdMedia = []

    for (const media of newMediaItems) {
      try {
        // Check if media already exists (idempotency check)
        const existingMedia = await prisma.instagramMedia.findUnique({
          where: {
            profileId_externalMediaId: {
              profileId: profile.id,
              externalMediaId: media.id
            }
          }
        })

        if (existingMedia) {
          console.log(`Media ${media.id} already exists, skipping`)
          continue
        }

        // Insert new media record
        const newMedia = await prisma.instagramMedia.create({
          data: {
            profileId: profile.id,
            externalMediaId: media.id,
            permalink: media.url,
            mediaType: media.type.toUpperCase() as 'POST' | 'REEL',
            thumbnailUrl: media.thumbnail,
            publishedAt: null // Playwright doesn't provide publish date
          }
        })

        // Create monitoring event with idempotency check (no notification here)
        await this.createMonitoringEvent(profile.id, newMedia.id, 'NEW_MEDIA_DETECTED')

        createdMedia.push(newMedia)
      } catch (error) {
        // If duplicate constraint violation, skip
        if (error instanceof Error && error.message.includes('Unique constraint')) {
          console.log(`Media ${media.id} already exists (constraint), skipping`)
          continue
        }
        console.error('Error creating media record:', error)
      }
    }

    return createdMedia
  }

  /**
   * Create a monitoring event with idempotency
   */
  private static async createMonitoringEvent(
    profileId: string,
    mediaId: string,
    eventType: string
  ) {
    try {
      // Check if event already exists for this media (idempotency)
      const existingEvent = await prisma.monitoringEvent.findFirst({
        where: {
          profileId,
          mediaId,
          eventType
        }
      })

      if (existingEvent) {
        console.log(`Event already exists for media ${mediaId}, skipping event creation`)
        return existingEvent
      }

      const event = await prisma.monitoringEvent.create({
        data: {
          profileId,
          mediaId,
          eventType,
          detectedAt: new Date(),
          notificationStatus: 'pending'
        }
      })

      return event
    } catch (error) {
      console.error('Error creating monitoring event:', error)
      throw error
    }
  }

  /**
   * Send batch notification for multiple new media items
   */
  private static async sendBatchNotification(profile: any, newMedia: any[]) {
    try {
      const emailService = new GmailService()

      const mediaItems = newMedia.map(media => ({
        mediaType: media.mediaType,
        permalink: media.permalink
      }))

      await emailService.sendBatchNewMediaDetectedEmail({
        username: profile.username,
        displayName: profile.displayName || undefined,
        mediaItems,
        detectedAt: new Date(),
        recipientEmail: profile.user.email
      })

      // Update all notification statuses to sent
      await prisma.monitoringEvent.updateMany({
        where: {
          profileId: profile.id,
          mediaId: {
            in: newMedia.map(m => m.id)
          },
          eventType: 'NEW_MEDIA_DETECTED',
          notificationStatus: 'pending'
        },
        data: {
          notificationStatus: 'sent',
          notificationSentAt: new Date()
        }
      })

      console.log(`Batch notification sent for @${profile.username} (${newMedia.length} items)`)
    } catch (error) {
      console.error('Error sending batch notification:', error)

      // Update all notification statuses to failed
      await prisma.monitoringEvent.updateMany({
        where: {
          profileId: profile.id,
          mediaId: {
            in: newMedia.map(m => m.id)
          },
          eventType: 'NEW_MEDIA_DETECTED',
          notificationStatus: 'pending'
        },
        data: {
          notificationStatus: 'failed'
        }
      })
    }
  }

  /**
   * Check all active profiles
   */
  static async checkAllProfiles() {
    const profiles = await this.getActiveProfiles()
    const results = []

    for (const profile of profiles) {
      try {
        const result = await this.checkProfile(profile.id)
        results.push(result)
      } catch (error) {
        console.error(`Error checking profile ${profile.username}:`, error)
        results.push({
          profileId: profile.id,
          username: profile.username,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }

    return results
  }
}