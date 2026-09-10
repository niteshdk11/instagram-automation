import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'

export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuth()

    // Get all accounts for the user
    const accounts = await prisma.instagramProfile.findMany({
      where: {
        userId: userId
      },
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        profileImageUrl: true,
        followerCount: true,
        followingCount: true,
        monitoringEnabled: true,
        monitorPosts: true,
        monitorReels: true,
        lastCheckedAt: true,
        lastSuccessfulCheckAt: true,
        lastError: true,
        createdAt: true
      }
    })

    return NextResponse.json({ accounts })
  } catch (error) {
    console.error('Get accounts error:', error)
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