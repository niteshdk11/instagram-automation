import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth/jwt'
import { prisma } from '@/lib/db/prisma'
import { InstagramPublicFetcher } from '@/lib/instagram/fetcher'
import { InstagramPublicDataError } from '@/lib/instagram/types'
import { AppError, AuthenticationError, ValidationError, handleApiError, logError } from '@/lib/errors'

export async function POST(request: NextRequest) {
  try {
    // Verify authentication
    const token = request.cookies.get('auth_token')?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '')

    if (!token) {
      throw new AuthenticationError()
    }

    const payload = await verifyToken(token)
    if (!payload) {
      throw new AuthenticationError('Invalid token')
    }

    const body = await request.json()
    const { username } = body

    if (!username) {
      throw new ValidationError('Username is required')
    }

    // Fetch profile data from Instagram
    const profileData = await InstagramPublicFetcher.fetchProfile(username)

    // Handle different profile statuses
    if (profileData.status === 'not_found') {
      return NextResponse.json({
        error: 'Instagram profile not found',
        code: 'PROFILE_NOT_FOUND',
        username: profileData.username
      }, { status: 404 })
    }

    if (profileData.status === 'private') {
      // For private profiles, return without creating profile record
      // Private accounts cannot be monitored
      return NextResponse.json({
        error: 'This account is private and cannot be monitored',
        code: 'PRIVATE_PROFILE',
        username: profileData.username,
        profileData: {
          username: profileData.username,
          profilePicture: profileData.profilePicture,
          followers: profileData.followers,
          following: profileData.following
        }
      }, { status: 403 })
    }

    // Public profile - process as before
    const existingProfile = await prisma.instagramProfile.findFirst({
      where: {
        userId: payload.userId,
        username: profileData.username || username
      }
    })

    let profile

    if (existingProfile) {
      profile = await prisma.instagramProfile.update({
        where: { id: existingProfile.id },
        data: {
          displayName: profileData.displayName,
          profileImageUrl: profileData.profilePicture,
          followerCount: profileData.followers,
          followingCount: profileData.following,
          bio: profileData.bio,
          updatedAt: new Date()
        }
      })
    } else {
      profile = await prisma.instagramProfile.create({
        data: {
          userId: payload.userId,
          username: profileData.username || username,
          profileUrl: profileData.profileUrl,
          displayName: profileData.displayName,
          profileImageUrl: profileData.profilePicture,
          followerCount: profileData.followers,
          followingCount: profileData.following,
          bio: profileData.bio
        }
      })
    }

    // Process media items (top 10)
    const mediaItems = []
    const allMedia = [...profileData.posts, ...profileData.reels].slice(0, 10)

    for (const media of allMedia) {
      try {
        const existingMedia = await prisma.instagramMedia.findUnique({
          where: {
            profileId_externalMediaId: {
              profileId: profile.id,
              externalMediaId: media.id
            }
          }
        })

        if (!existingMedia) {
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
          mediaItems.push(newMedia)
        } else {
          mediaItems.push(existingMedia)
        }
      } catch (error) {
        logError('fetch-profile', error, { mediaId: media.id })
      }
    }

    return NextResponse.json({
      profile: {
        id: profile.id,
        username: profile.username,
        profileUrl: profile.profileUrl,
        displayName: profile.displayName,
        profileImageUrl: profile.profileImageUrl,
        followerCount: profile.followerCount,
        followingCount: profile.followingCount,
        bio: profile.bio,
        monitoringEnabled: profile.monitoringEnabled,
        monitorPosts: profile.monitorPosts,
        monitorReels: profile.monitorReels,
        lastCheckedAt: profile.lastCheckedAt,
        lastSuccessfulCheckAt: profile.lastSuccessfulCheckAt,
        lastError: profile.lastError,
        isPrivate: false,
        verified: profileData.verified,
        category: profileData.category
      },
      media: mediaItems.map(media => ({
        id: media.id,
        externalMediaId: media.externalMediaId,
        permalink: media.permalink,
        mediaType: media.mediaType,
        thumbnailUrl: media.thumbnailUrl,
        publishedAt: media.publishedAt,
        firstSeenAt: media.firstSeenAt
      })),
      status: 'ok'
    })
  } catch (error) {
    logError('fetch-profile', error)

    if (error instanceof InstagramPublicDataError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 }
      )
    }

    if (error instanceof AppError) {
      return NextResponse.json(
        handleApiError(error),
        { status: error.statusCode }
      )
    }

    return NextResponse.json(
      handleApiError(error),
      { status: 500 }
    )
  }
}