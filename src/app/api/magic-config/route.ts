import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { prisma } from '@/lib/db/prisma'

interface MagicRequestBody {
    type: 'post' | 'accountWeekly'
    instagramAccountId: string
    instagramPostId?: string
    frequency?: 'weekly'
    automationEnabled?: boolean
    metrics: Record<string, unknown>
    price?: number
}

function isMetricMap(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function POST(request: NextRequest) {
    try {
        const { userId } = await requireAuth()
        const body = (await request.json()) as Partial<MagicRequestBody>

        if (body.type !== 'post' && body.type !== 'accountWeekly') {
            return NextResponse.json({ error: 'A valid Magic request type is required' }, { status: 400 })
        }

        if (!body.instagramAccountId || !isMetricMap(body.metrics)) {
            return NextResponse.json({ error: 'Account identifier and metrics are required' }, { status: 400 })
        }

        if (body.type === 'post' && !body.instagramPostId) {
            return NextResponse.json({ error: 'Post identifier is required' }, { status: 400 })
        }

        if (body.type === 'accountWeekly' && (body.frequency !== 'weekly' || body.automationEnabled !== true)) {
            return NextResponse.json({ error: 'Weekly Magic requires enabled automation' }, { status: 400 })
        }

        const account = await prisma.instagramProfile.findFirst({
            where: { id: body.instagramAccountId, userId },
            select: { id: true },
        })

        if (!account) {
            return NextResponse.json({ error: 'Instagram account not found' }, { status: 404 })
        }

        const invalidMetric = Object.values(body.metrics).some(
            (value) => typeof value !== 'number' || !Number.isFinite(value) || value < 0
        )

        if (invalidMetric) {
            return NextResponse.json({ error: 'Metrics must contain non-negative numbers' }, { status: 400 })
        }

        // This endpoint intentionally only validates and hands off the structured order.
        // Persistence and fulfillment can consume this contract later.
        return NextResponse.json({
            accepted: true,
            order: {
                type: body.type,
                instagramAccountId: body.instagramAccountId,
                ...(body.instagramPostId ? { instagramPostId: body.instagramPostId } : {}),
                ...(body.frequency ? { frequency: body.frequency } : {}),
                metrics: body.metrics,
                price: body.price ?? null,
            },
        }, { status: 202 })
    } catch (error) {
        console.error('Magic config request error:', error)
        if (error instanceof Error && error.message === 'Unauthorized') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
    }
}
