import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth/jwt'
import { prisma } from '@/lib/db/prisma'

export async function GET(request: NextRequest) {
  try {
    // Verify authentication
    const token = request.cookies.get('auth_token')?.value || 
                  request.headers.get('authorization')?.replace('Bearer ', '')

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const payload = await verifyToken(token)
    if (!payload) {
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      )
    }

    // Get monitoring events for the user
    const events = await prisma.monitoringEvent.findMany({
      where: {
        profile: {
          userId: payload.userId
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
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}