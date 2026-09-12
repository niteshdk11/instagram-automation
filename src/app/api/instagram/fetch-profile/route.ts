import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { AppError, ValidationError, handleApiError, logError } from '@/lib/errors'

export async function POST(request: NextRequest) {
  try {
    await requireAuth()

    const body = await request.json()
    const { username } = body

    if (!username) {
      throw new ValidationError('Username is required')
    }

    // Call external Playwright service for profile data
    const externalServiceUrl = process.env.INSTAGRAM_API_URL || 'http://localhost:8080'
    const response = await fetch(`${externalServiceUrl}/api/fetch-instagram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    })

    if (!response.ok) {
      throw new Error(`External service error: ${response.status}`)
    }

    const { success, data, error } = await response.json()

    if (!success) {
      throw new Error(`Failed to fetch profile: ${error}`)
    }

    // Handle different profile statuses
    if (data.isNotFound) {
      return NextResponse.json({
        error: 'Instagram profile not found',
        code: 'PROFILE_NOT_FOUND',
        username: data.username
      }, { status: 404 })
    }

    if (data.isPrivate) {
      // For private profiles, return without creating profile record
      return NextResponse.json({
        error: 'This account is private and cannot be monitored',
        code: 'PRIVATE_PROFILE',
        username: data.username,
        profileData: {
          username: data.username,
          profilePicture: data.profilePic,
          followers: data.followers,
          following: data.following
        }
      }, { status: 403 })
    }

    // Public profile - return data for preview (no auto-save)
    const mediaItems = data.posts.slice(0, 10).map((post: any) => ({
      id: post.id,
      externalMediaId: post.id,
      permalink: post.url,
      mediaType: post.type.toUpperCase() as 'POST' | 'REEL',
      thumbnailUrl: post.thumbnail,
      publishedAt: null,
      firstSeenAt: new Date().toISOString()
    }))

    return NextResponse.json({
      profile: {
        username: data.username,
        profileUrl: `https://www.instagram.com/${data.username}/`,
        displayName: data.displayName,
        profileImageUrl: data.profilePic,
        followerCount: data.followers,
        followingCount: data.following,
        bio: data.bio,
        verified: data.verified,
        category: data.category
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