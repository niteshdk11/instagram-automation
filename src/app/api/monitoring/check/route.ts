import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { GmailService } from '@/lib/email/gmail'

/**
 * Optimized Monitoring Check Endpoint
 * 
 * This endpoint is triggered by external cron service (cron-job.org)
 * to check monitored Instagram profiles efficiently.
 * 
 * ALGORITHM:
 * 1. Load all active monitored profiles
 * 2. Group profiles by user and priority
 * 3. Use batch monitoring endpoint for efficiency
 * 4. Stagger requests to avoid rate limits
 * 5. Process results and send notifications
 * 
 * SCHEDULING:
 * - High priority: Every 5 minutes
 * - Normal priority: Every 10 minutes  
 * - Low priority: Every 15 minutes
 * - Distributes load evenly over time
 */
export async function POST() {
  try {
    console.log('Starting optimized monitoring cycle...')
    const startTime = Date.now()

    // Get all active monitored profiles with their last check time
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

    // Intelligent scheduling: check only profiles that need checking
    const CHECK_INTERVALS = {
      high: 5 * 60 * 1000,    // 5 minutes
      normal: 10 * 60 * 1000,  // 10 minutes
      low: 15 * 60 * 1000      // 15 minutes
    }

    const now = Date.now()
    const profilesToCheck = profiles.filter(profile => {
      if (!profile.lastCheckedAt) return true // Never checked

      const timeSinceLastCheck = now - profile.lastCheckedAt.getTime()

      // Determine priority based on account age and activity
      let priority = 'normal'
      if (profile.followerCount && profile.followerCount > 10000) {
        priority = 'high' // Popular accounts checked more frequently
      } else if (profile.followerCount && profile.followerCount < 1000) {
        priority = 'low' // Small accounts checked less frequently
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

    // Limit concurrent checks to avoid overwhelming the service
    const MAX_CONCURRENT_CHECKS = 5
    const profilesToProcess = profilesToCheck.slice(0, MAX_CONCURRENT_CHECKS)

    console.log(`Processing ${profilesToProcess.length} profiles (max ${MAX_CONCURRENT_CHECKS} concurrent)`)

    const externalServiceUrl = process.env.INSTAGRAM_API_URL || 'http://localhost:8080'
    const results = []

    // Process profiles in batches for efficiency
    for (const profile of profilesToProcess) {
      try {
        console.log(`Checking profile: @${profile.username}`)

        // Update last checked time immediately to prevent duplicate checks
        await prisma.instagramProfile.update({
          where: { id: profile.id },
          data: {
            lastCheckedAt: new Date()
          }
        })

        // Call external Playwright service for profile data
        const response = await fetch(`${externalServiceUrl}/api/fetch-instagram`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: profile.username })
        })

        if (!response.ok) {
          throw new Error(`External service error: ${response.status}`)
        }

        const { success, data, error, cached } = await response.json()

        if (!success) {
          throw new Error(`Failed to fetch profile: ${error}`)
        }

        // Update profile stats from external service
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
            lastError: null
          }
        })

        // Detect new posts by comparing with existing media
        const existingMediaIds = new Set(profile.media.map((m: any) => m.externalMediaId))
        const newPosts = data.posts.filter((post: any) => !existingMediaIds.has(post.id))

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

            // Create monitoring event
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

          const emailService = new GmailService()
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

          // Update notification statuses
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
          cached: cached || false
        })

        // Add small delay between requests to avoid rate limits
        if (profilesToProcess.indexOf(profile) < profilesToProcess.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 2000))
        }

      } catch (error) {
        console.error(`Error checking profile ${profile.username}:`, error)

        // Update error information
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

    console.log(`Monitoring cycle completed in ${duration}ms`)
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
      results
    })

  } catch (error) {
    console.error('Error in monitoring cycle:', error)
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