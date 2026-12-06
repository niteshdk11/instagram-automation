import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'
import { postRecords } from '@/lib/instagram-monitor/monitor'
import { fetchProfileAndPosts, InstagramProfileError, instagramUsername } from '@/lib/instagram-monitor/profile'

export async function GET() {
  try {
    const { userId } = await requireAuth()
    const accounts = await prisma.instagramProfile.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, username: true, displayName: true, profileUrl: true,
        monitoringEnabled: true, lastCheckedAt: true, lastError: true
      }
    })
    return NextResponse.json({ accounts })
  } catch (error) {
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('Could not load accounts', error)
    return NextResponse.json({ error: 'Could not load accounts' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const { userId } = await requireAuth()
    const username = instagramUsername((await request.json())?.username)
    if (!username) return NextResponse.json({ error: 'Enter a valid Instagram username' }, { status: 400 })
    const { posts, ...profile } = await fetchProfileAndPosts(username)
    const account = await prisma.$transaction(async tx => {
      // Serialize registrations for this user and username without changing existing records.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${userId + ':' + username}, 0))`
      const existing = await tx.instagramProfile.findFirst({
        where: { userId, username: { equals: username, mode: 'insensitive' } },
        select: { id: true }
      })
      if (existing) return null

      const now = new Date()
      return tx.instagramProfile.create({
        data: {
          ...profile, userId, monitoringEnabled: true, monitoringStartedAt: now,
          lastCheckedAt: now, lastSuccessfulCheckAt: now,
          media: { create: postRecords(posts) },
          monitoringEvents: { create: {
            eventType: 'BASELINE_RECORDED', notificationStatus: 'not_applicable',
            detectedAt: now, detail: posts.length + ' visible posts and reels recorded'
          } }
        },
        select: { id: true }
      })
    })
    if (!account) return NextResponse.json({ error: 'This account is already on your list' }, { status: 409 })

    return NextResponse.json({ account }, { status: 201 })
  } catch (error) {
    if (error instanceof InstagramProfileError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('Could not start monitoring', error)
    return NextResponse.json({ error: 'Could not start monitoring' }, { status: 500 })
  }
}
