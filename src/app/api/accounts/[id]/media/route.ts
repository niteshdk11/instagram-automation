import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireAuth()

    const { id } = await params

    // Verify account belongs to user
    const account = await prisma.instagramProfile.findFirst({
      where: {
        id: id,
        userId: userId
      }
    })

    if (!account) {
      return NextResponse.json(
        { error: 'Account not found' },
        { status: 404 }
      )
    }

    // Get media for this account
    const media = await prisma.instagramMedia.findMany({
      where: {
        profileId: id
      },
      orderBy: {
        firstSeenAt: 'desc'
      }
    })

    return NextResponse.json(media)
  } catch (error) {
    console.error('Get media error:', error)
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
