import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { GmailService } from '@/lib/email/gmail'

/**
 * Batch Monitoring Endpoint (Optimized)
 * 
 * This endpoint uses the new batch monitoring API from the Playwright service
 * to check multiple accounts efficiently in a single request.
 * 
 * Advantages:
 * - Reduces HTTP overhead (1 request vs N requests)
 * - Better caching utilization
 * - Intelligent rate limiting handled by service
 * - Detailed statistics and monitoring
 */
export async function POST() {
  try {
    console.log('Starting batch monitoring cycle...')
    const startTime = Date.now()

    // Get all active monitored profiles
    const profiles = await prisma.instagramProfile.findMany({
      where: {
        monitoringEnabled: true
      },
      include: {
        user: true,
        media: true
      },
      orderBy: [
        { lastCheckedAt: 'asc' }, // Check oldest first
        { createdAt: 'asc' }
      ]
    })

    if (profiles.length === 0) {
      console.log('No active profiles to monitor')
      return NextResponse.json({
        success: true,
        message: 'No active profiles to monitor',
        profilesChecked: 0,
        duration: Date.now() - startTime
      })
    }

    console.log(`Found ${profiles.length} active profiles to monitor`)

    // Intelligent scheduling
    const CHECK_INTERVALS = {
      high: 5 * 60 * 1000,    // 5 minutes
      normal: 10 * 60 * 1000,  // 10 minutes
      low: 15 * 60 * 1000      // 15 minutes
    }

    const now = Date.now()
    const profilesToCheck = profiles.filter(profile => {
      if (!profile.lastCheckedAt) return true

      const timeSinceLastCheck = now - profile.lastCheckedAt.getTime()

      // Determine priority based on account size
      let priority = 'normal'
      if (profile.followerCount && profile.followerCount > 10000) {
        priority = 'high'
      } else if (profile.followerCount && profile.followerCount < 1000) {
        priority = 'low'
      }

      const interval = CHECK_INTERVALS[priority as keyof typeof CHECK_INTERVALS]
      return timeSinceLastCheck >= interval
    })

    console.log(`Profiles needing check: ${profilesToCheck.length}/${profiles.length}`)

    if (profilesToCheck.length === 0) {
      console.log('No profiles need checking at this time')
      return NextResponse.json({
        success: true,
        message: 'No profiles need checking at this time',
        profilesChecked: 0,
        profilesSkipped: profiles.length,
        duration: Date.now() - startTime
      })
    }

    // Limit batch size to avoid overwhelming the service
    const MAX_BATCH_SIZE = 5
    const profilesToProcess = profilesToCheck.slice(0, MAX_BATCH_SIZE)

    console.log(`Processing ${profilesToProcess.length} profiles in batch (max ${MAX_BATCH_SIZE})`)

    const externalServiceUrl = process.env.INSTAGRAM_API_URL || 'http://localhost:8080'

    // Prepare accounts for batch monitoring
    const accounts = profilesToProcess.map(profile => ({
      username: profile.username,
      priority: profile.followerCount && profile.followerCount > 10000 ? 'high' :
        profile.followerCount && profile.followerCount < 1000 ? 'low' : 'normal',
      lastChecked: profile.lastCheckedAt?.toISOString()
    }))

    // Call batch monitoring endpoint
    const batchResponse = await fetch(`${externalServiceUrl}/api/batch-monitor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accounts })
    })

    if (!batchResponse.ok) {
      throw new Error(`Batch monitoring service error: ${batchResponse.status}`)
    }

    const batchData = await batchResponse.json()

    if (!batchData.success) {
      throw new Error(`Batch monitoring failed: ${batchData.error}`)
    }

    console.log(`Batch monitoring completed: ${batchData.summary.successful}/${batchData.summary.total} successful`)
    console.log(`Cache hits: ${batchData.summary.cached}, Pool stats:`, batchData.poolStats)

    // Process results and update database
    const results = []
    const emailService = new GmailService()

    for (const batchResult of batchData.results) {
      const profile = profilesToProcess.find(p => p.username === batchResult.username)
      if (!profile) continue

      try {
        if (!batchResult.success) {
          console.error(`Failed to check @${batchResult.username}: ${batchResult.error}`)

          await prisma.instagramProfile.update({
            where: { id: profile.id },
            data: {
              lastError: batchResult.error,
              lastCheckedAt: new Date()
            }
          })

          results.push({
            profileId: profile.id,
            username: profile.username,
            success: false,
            error: batchResult.error
          })
          continue
        }

        const data = batchResult.data

        // Update profile stats
        await prisma.instagramProfile.update({
          where: { id: profile.id },
          data: {
            displayName: data.displayName,
            profileImageUrl: data.profilePic,
            followerCount: data.followers,
            followingCount: data.following,
            bio: data.bio,
            verified: data.verified,
            category: data.category,
            lastSuccessfulCheckAt: new Date(),
            lastError: null,
            lastCheckedAt: new Date()
          }
        })

        // Detect new posts
        const existingMediaIds = new Set(profile.media.map((m: any) => m.externalMediaId))
        const newPosts = (data.posts || []).filter((post: any) => !existingMediaIds.has(post.id))

        // Save new media and create events
        const createdMedia = []
        for (const post of newPosts) {
          try {
            const newMedia = await prisma.instagramMedia.create({
              data: {
                profileId: profile.id,
                externalMediaId: post.id,
                permalink: post.url,
                mediaType: post.type.toUpperCase() as 'POST' | 'REEL',
                thumbnailUrl: post.thumbnail,
                publishedAt: null
              }
            })

            await prisma.monitoringEvent.create({
              data: {
                profileId: profile.id,
                mediaId: newMedia.id,
                eventType: 'NEW_MEDIA_DETECTED',
                detectedAt: new Date(),
                notificationStatus: 'pending'
              }
            })

            createdMedia.push(newMedia)
          } catch (error) {
            console.error('Error creating media record:', error)
          }
        }

        // Send email notifications if new media found
        if (createdMedia.length > 0) {
          console.log(`Found ${createdMedia.length} new media items for @${profile.username}`)

          const mediaItems = createdMedia.map(media => ({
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

          await prisma.monitoringEvent.updateMany({
            where: {
              profileId: profile.id,
              mediaId: {
                in: createdMedia.map(m => m.id)
              },
              eventType: 'NEW_MEDIA_DETECTED',
              notificationStatus: 'pending'
            },
            data: {
              notificationStatus: 'sent',
              notificationSentAt: new Date()
            }
          })

          console.log(`Batch notification sent for @${profile.username} (${createdMedia.length} items)`)
        }

        results.push({
          profileId: profile.id,
          username: profile.username,
          newMediaCount: createdMedia.length,
          success: true,
          cached: batchResult.cached
        })

      } catch (error) {
        console.error(`Error processing result for @${profile.username}:`, error)

        await prisma.instagramProfile.update({
          where: { id: profile.id },
          data: {
            lastError: error instanceof Error ? error.message : 'Unknown error'
          }
        })

        results.push({
          profileId: profile.id,
          username: profile.username,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
      }
    }

    const successCount = results.filter(r => r.success).length
    const failureCount = results.filter(r => !r.success).length
    const cachedCount = results.filter(r => r.cached).length
    const totalNewMedia = results.reduce((sum, r) => {
      if ('newMediaCount' in r) {
        return sum + (r.newMediaCount || 0)
      }
      return sum
    }, 0)

    const duration = Date.now() - startTime

    console.log(`Batch monitoring cycle completed in ${duration}ms`)
    console.log(`Profiles checked: ${results.length}/${profiles.length}`)
    console.log(`Success: ${successCount}, Failures: ${failureCount}, Cached: ${cachedCount}`)
    console.log(`New media detected: ${totalNewMedia}`)

    return NextResponse.json({
      success: true,
      profilesChecked: results.length,
      profilesSkipped: profiles.length - results.length,
      successCount,
      failureCount,
      cachedCount,
      totalNewMedia,
      duration,
      batchStats: batchData.summary,
      poolStats: batchData.poolStats,
      results
    })

  } catch (error) {
    console.error('Error in batch monitoring cycle:', error)
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}

// Also support GET for manual testing
export async function GET() {
  return POST()
}
