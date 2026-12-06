import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/helpers'
import { fetchProfileAndPosts, InstagramProfileError, instagramUsername } from '@/lib/instagram-monitor/profile'

export async function POST(request: Request) {
  try {
    await requireAuth()
    const username = instagramUsername((await request.json())?.username)
    if (!username) return NextResponse.json({ error: 'Enter a valid Instagram username' }, { status: 400 })
    const { posts, ...profile } = await fetchProfileAndPosts(username, true)
    return NextResponse.json({ profile, posts })
  } catch (error) {
    if (error instanceof InstagramProfileError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    if (error instanceof Error && error.message === 'Unauthorized') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    console.error('Could not fetch Instagram profile', error)
    return NextResponse.json({ error: 'Could not fetch Instagram profile' }, { status: 502 })
  }
}
