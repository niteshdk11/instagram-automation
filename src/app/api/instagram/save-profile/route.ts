import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireAuth()

    const body = await request.json()
    const { username } = body

    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400 }
      )
    }

    // Auto-generate profileUrl from username
    const profileUrl = `https://www.instagram.com/${username}/`

    // Get additional profile data if provided
    const {
      displayName,
      profileImageUrl,
      followerCount,
      followingCount,
      bio,
      verified,
      category
    } = body

    // Check if profile already exists for this user
    const existingProfile = await prisma.instagramProfile.findFirst({
      where: {
        userId: userId,
        username
      }
    })

    if (existingProfile) {
      return NextResponse.json(
        { error: 'Account already exists', code: 'DUPLICATE_ACCOUNT' },
        { status: 409 }
      )
    }

    // Create new profile (only for new accounts)
    const profile = await prisma.instagramProfile.create({
      data: {
        userId: userId,
        username,
        profileUrl,
        displayName,
        profileImageUrl,
        followerCount,
        followingCount,
        bio,
        verified,
        category,
        monitoringEnabled: false,
        monitorPosts: true,
        monitorReels: true
      }
    })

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
        verified: profile.verified,
        category: profile.category
      }
    })
  } catch (error) {
    console.error('Save profile error:', error)
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}