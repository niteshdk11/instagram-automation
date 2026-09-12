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

    return NextResponse.json(account)
  } catch (error) {
    console.error('Get account error:', error)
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

export async function DELETE(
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

    // Delete account (cascade will delete media and events)
    // Explicitly delete related data to ensure cleanup
    await prisma.$transaction([
      // Delete monitoring events
      prisma.monitoringEvent.deleteMany({
        where: { profileId: id }
      }),
      // Delete media
      prisma.instagramMedia.deleteMany({
        where: { profileId: id }
      }),
      // Delete profile
      prisma.instagramProfile.delete({
        where: { id }
      })
    ])

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete account error:', error)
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