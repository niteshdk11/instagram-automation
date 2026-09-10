import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'

export async function GET(request: NextRequest) {
  try {
    const { userId } = await requireAuth()

    // Get monitoring events for the user
    const events = await prisma.monitoringEvent.findMany({
      where: {
        profile: {
          userId: userId
        }
      },
      include: {
        profile: {
          select: {
            username: true,
            displayName: true
          }
        },
        media: {
          select: {
            mediaType: true,
            permalink: true,
            thumbnailUrl: true
          }
        }
      },
      orderBy: {
        detectedAt: 'desc'
      },
      take: 50
    })

    return NextResponse.json({
      events: events.map(event => ({
        id: event.id,
        eventType: event.eventType,
        detectedAt: event.detectedAt,
        notificationStatus: event.notificationStatus,
        notificationSentAt: event.notificationSentAt,
        profile: event.profile,
        media: event.media
      }))
    })
  } catch (error) {
    console.error('Get monitoring events error:', error)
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