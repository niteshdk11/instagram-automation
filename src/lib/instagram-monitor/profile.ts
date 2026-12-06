import { chromium, type Browser } from 'playwright'
import { extractMedia, profilePostLinks } from './instagram-media'

let browser: Browser | undefined
let queue = Promise.resolve()

export class InstagramProfileError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message)
  }
}

export function instagramUsername(value: unknown) {
  if (typeof value !== 'string') return null
  const username = value.trim().replace(/^@/, '').toLowerCase()
  return /^[a-z0-9_][a-z0-9_.]{0,29}$/.test(username) ? username : null
}

function parseCount(value: string | null | undefined): number | null {
  const match = value?.trim().match(/^([0-9][0-9,]*(?:\.[0-9]+)?)\s*([KMB])?$/i)
  if (!match) return null
  const multiplier = { K: 1_000, M: 1_000_000, B: 1_000_000_000 }
  const suffix = match[2]?.toUpperCase() as keyof typeof multiplier | undefined
  return Math.round(Number(match[1].replace(/,/g, '')) * (suffix ? multiplier[suffix] : 1))
}

export function fetchProfileAndPosts(username: string, preview = false) {
  const result = queue.then(async () => {
    if (!browser?.isConnected()) {
      browser = await chromium.launch({ headless: true })
    }

    const context = await browser.newContext({ locale: 'en-US' })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(5_000)
      const profileUrl = 'https://www.instagram.com/' + username + '/'
      const response = await page.goto(profileUrl, { waitUntil: 'domcontentloaded', timeout: 25_000 })
      if (response?.status() === 404) throw new InstagramProfileError('Instagram profile not found', 404)
      if (!response?.ok() || new URL(page.url()).pathname.toLowerCase().replace(/\/$/, '') !== '/' + username) {
        throw new InstagramProfileError('Instagram did not return the requested profile')
      }

      const pageContent = page.locator('header, main a[href*="/p/"], main a[href*="/reel/"]').first()
      await pageContent.waitFor({ state: 'attached' }).catch(() => {})
      const body = await page.locator('body').innerText()
      if (/profile isn.t available|sorry, this page isn.t available/i.test(body)) {
        throw new InstagramProfileError('Instagram profile not found', 404)
      }
      if (/this (?:profile|account) is private/i.test(body)) {
        throw new InstagramProfileError('This Instagram account is private', 403)
      }

      const title = await page.locator('meta[property="og:title"]').getAttribute('content', { timeout: 1_000 }).catch(() => null)
      const description = await page.locator('meta[property="og:description"]').getAttribute('content', { timeout: 1_000 }).catch(() => null)
      const profileImageUrl = await page.locator('meta[property="og:image"]').getAttribute('content', { timeout: 1_000 }).catch(() => null)

      if (preview) {
        const fields = await page.evaluate(() => {
          const header = document.querySelector('header')
          const counts = Object.fromEntries(['followers', 'following'].map(label => {
            const link = header?.querySelector('a[href$="/' + label + '/"]')
            return [label, link?.querySelector('[title]')?.getAttribute('title') ?? null]
          }))
          const bio = header?.querySelector('[data-testid="user-bio"], [data-testid="profile-bio"], span[dir="auto"]._ap3a._aaco._aacu._aacx._aad7._aade')?.textContent?.trim()
          const photo = header?.querySelector<HTMLImageElement>('img[alt*="profile picture" i]')?.src
          return { counts, bio, photo }
        })
        const metaCount = (label: string) =>
          parseCount(description?.match(new RegExp('([0-9][0-9,.]*\\s?[KMB]?)\\s+' + label + '\\b', 'i'))?.[1])
        const bioFromMeta = description?.match(/on Instagram:\s*["\u201c]([\s\S]*)["\u201d]\s*$/i)?.[1]
        return {
          username, profileUrl, displayName: title?.split(' (@')[0] || null,
          profileImageUrl: fields.photo || profileImageUrl,
          followerCount: parseCount(fields.counts.followers) ?? metaCount('followers'),
          followingCount: parseCount(fields.counts.following) ?? metaCount('following'),
          postCount: metaCount('posts'),
          bio: fields.bio || bioFromMeta || null,
          posts: await extractMedia(page, username)
        }
      }

      if (!/\bNo posts yet\b/i.test(body)) {
        await page.locator(profilePostLinks(username))
          .first().waitFor({ state: 'attached', timeout: 4_000 }).catch(() => {})
      }
      const posts = await extractMedia(page, username)
      const emptyGrid = /\bNo posts yet\b/i.test(body) ||
        (title?.toLowerCase().includes('(@' + username + ')') && /(?:^|,\s*)0\s+posts\b/i.test(description ?? ''))
      if (!posts.length && !emptyGrid) {
        throw new InstagramProfileError('Instagram did not return a readable post grid')
      }

      return {
        username,
        profileUrl,
        displayName: title?.split(' (@')[0] || null,
        profileImageUrl,
        posts
      }
    } finally {
      await context.close()
    }
  })

  queue = result.then(() => {}, () => {})
  return result
}
