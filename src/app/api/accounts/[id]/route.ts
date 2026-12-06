import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'
import { postRecords } from '@/lib/instagram-monitor/monitor'
import { fetchProfileAndPosts, InstagramProfileError } from '@/lib/instagram-monitor/profile'

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { userId } = await requireAuth()
    const { id } = await params
    const { monitoringEnabled } = await request.json()
    if (typeof monitoringEnabled !== 'boolean') {
      return NextResponse.json({ error: 'Choose whether monitoring is active' }, { status: 400 })
    }
    const profile = await prisma.instagramProfile.findFirst({
      where: { id, userId },
      select: { id: true, username: true, monitoringEnabled: true }
    })
    if (!profile) return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    if (profile.monitoringEnabled === monitoringEnabled) return NextResponse.json({ success: true })

    if (!monitoringEnabled) {
      await prisma.instagramProfile.updateMany({ where: { id, userId }, data: { monitoringEnabled: false } })
    } else {
      const { posts } = await fetchProfileAndPosts(profile.username.toLowerCase())
      await prisma.$transaction(async tx => {
        const now = new Date()
        const updated = await tx.instagramProfile.updateMany({
          where: { id, userId, monitoringEnabled: false },
          data: { monitoringEnabled: true, monitoringStartedAt: now, lastCheckedAt: now, lastSuccessfulCheckAt: now, lastError: null }
        })
        if (!updated.count) return
        await tx.monitoringEvent.create({
          data: { profileId: id, eventType: 'BASELINE_RECORDED', notificationStatus: 'not_applicable',
            detectedAt: now, detail: posts.length + ' visible posts and reels recorded' }
        })
        if (posts.length) {
          await tx.instagramMedia.createMany({
            data: postRecords(posts).map(post => ({ ...post, profileId: id })),
            skipDuplicates: true
          })
        }
      })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    return accountError(error)
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const { userId } = await requireAuth()
    const { id } = await params
    const deleted = await prisma.instagramProfile.deleteMany({ where: { id, userId } })
    if (!deleted.count) return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    return accountError(error)
  }
}

function accountError(error: unknown) {
  if (error instanceof InstagramProfileError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (error instanceof Error && error.message === 'Unauthorized') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  console.error('Could not update account', error)
  return NextResponse.json({ error: 'Could not update account' }, { status: 500 })
}
