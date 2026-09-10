import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { InstagramPublicFetcher } from '@/lib/instagram/fetcher'
import { InstagramPublicDataError } from '@/lib/instagram/types'
import { AppError, ValidationError, handleApiError, logError } from '@/lib/errors'

export async function POST(request: NextRequest) {
  try {
    await requireAuth()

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

    // Public profile - return data for preview (no auto-save)
    const mediaItems = []
    const allMedia = [...profileData.posts, ...profileData.reels].slice(0, 10)

    for (const media of allMedia) {
      mediaItems.push({
        id: media.id,
        externalMediaId: media.id,
        permalink: media.url,
        mediaType: media.type.toUpperCase() as 'POST' | 'REEL',
        thumbnailUrl: media.thumbnail,
        publishedAt: null,
        firstSeenAt: new Date().toISOString()
      })
    }

    return NextResponse.json({
      profile: {
        username: profileData.username,
        profileUrl: profileData.profileUrl,
        displayName: profileData.displayName,
        profileImageUrl: profileData.profilePicture,
        followerCount: profileData.followers,
        followingCount: profileData.following,
        bio: profileData.bio,
        verified: profileData.verified,
        category: profileData.category
      },
      media: mediaItems,
      status: 'ok'
    })
  } catch (error) {
    logError('fetch-profile', error)

    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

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