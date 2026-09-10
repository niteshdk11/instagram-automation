import { NextRequest, NextResponse } from 'next/server'
import { verifyToken } from '@/lib/auth/jwt'
import { prisma } from '@/lib/db/prisma'

export async function POST(request: NextRequest) {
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

    const body = await request.json()
    const { profileId, monitoringEnabled, monitorPosts, monitorReels } = body

    if (!profileId) {
      return NextResponse.json(
        { error: 'Profile ID is required' },
        { status: 400 }
      )
    }

    // Verify profile belongs to user
    const profile = await prisma.instagramProfile.findFirst({
      where: {
        id: profileId,
        userId: payload.userId
      }
    })

    if (!profile) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 404 }
      )
    }

    // Update monitoring settings
    const updateData: any = {
      monitoringEnabled: monitoringEnabled !== undefined ? monitoringEnabled : profile.monitoringEnabled,
      monitorPosts: monitorPosts !== undefined ? monitorPosts : profile.monitorPosts,
      monitorReels: monitorReels !== undefined ? monitorReels : profile.monitorReels,
      updatedAt: new Date()
    }

    // Set monitoring started time if enabling monitoring for the first time
    if (monitoringEnabled === true && !profile.monitoringStartedAt) {
      updateData.monitoringStartedAt = new Date()
    }

    const updatedProfile = await prisma.instagramProfile.update({
      where: { id: profileId },
      data: updateData
    })

    return NextResponse.json({
      profile: {
        id: updatedProfile.id,
        username: updatedProfile.username,
        monitoringEnabled: updatedProfile.monitoringEnabled,
        monitorPosts: updatedProfile.monitorPosts,
        monitorReels: updatedProfile.monitorReels
      }
    })
  } catch (error) {
    console.error('Update monitoring error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}