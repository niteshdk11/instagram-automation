import { chromium, type Page } from 'playwright'
import { InstagramProfile, InstagramMedia, InstagramPublicDataError } from './types'

/**
 * InstagramPublicFetcher - Playwright-based Instagram data fetcher
 * 
 * This service uses Playwright to fetch Instagram profile data, handling:
 * - Public profiles with top 10 posts/reels
 * - Private profiles (basic info only)
 * - Non-existent profiles
 */
export class InstagramPublicFetcher {
  private static readonly MAX_MEDIA_ITEMS = 10
  private static readonly REQUEST_TIMEOUT = 45000

  /**
   * Fetch public Instagram profile information
   */
  static async fetchProfile(usernameOrUrl: string): Promise<InstagramProfile> {
    const username = this.extractUsername(usernameOrUrl)
    const profileUrl = `https://www.instagram.com/${username}/`

    try {
      const browser = await chromium.launch({
        headless: true,
      })

      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000,
        },
        locale: 'en-US',
        userAgent:
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/153.0.0.0 Safari/537.36',
      })

      const page = await context.newPage()

      try {
        await page.goto(profileUrl, {
          waitUntil: 'domcontentloaded',
          timeout: this.REQUEST_TIMEOUT,
        })

        // Give Instagram's client-side rendering time
        await page.waitForTimeout(4000)

        // Detect page status
        const status = await this.detectPageStatus(page)

        if (status === 'not_found') {
          await browser.close()
          return {
            status: 'not_found',
            username: username,
            profileUrl,
            displayName: null,
            bio: null,
            profilePicture: null,
            followers: null,
            following: null,
            verified: false,
            category: null,
            accountType: 'unknown',
            totalMediaFound: 0,
            posts: [],
            reels: [],
          }
        }

        if (status === 'private') {
          const profileData = await this.extractPrivateProfileData(page, username, profileUrl)
          await browser.close()
          return profileData
        }

        // Public profile
        const profileData = await this.extractPublicProfileData(page, username, profileUrl)
        await browser.close()
        return profileData
      } catch (error) {
        await browser.close()
        throw error
      }
    } catch (error) {
      if (error instanceof InstagramPublicDataError) {
        throw error
      }
      console.error('[InstagramFetcher] Detailed error:', error)
      throw new InstagramPublicDataError(
        error instanceof Error ? error.message : 'Network error while fetching profile',
        'NETWORK_ERROR'
      )
    }
  }

  /**
   * Fetch recent public media from Instagram profile
   */
  static async fetchRecentMedia(usernameOrUrl: string): Promise<InstagramMedia[]> {
    const profile = await this.fetchProfile(usernameOrUrl)

    if (profile.status !== 'ok') {
      return []
    }

    return [...profile.posts, ...profile.reels].slice(0, this.MAX_MEDIA_ITEMS)
  }

  /**
   * Fetch both profile and recent media
   */
  static async fetchProfileWithMedia(usernameOrUrl: string): Promise<InstagramProfile> {
    return await this.fetchProfile(usernameOrUrl)
  }

  /**
   * Extract username from username or URL
   */
  private static extractUsername(input: string): string {
    if (!input || typeof input !== 'string') {
      throw new Error('Invalid input: username or URL is required')
    }

    const trimmed = input.trim().toLowerCase()

    // Remove @ prefix if present
    let username = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed

    // If it's a URL, extract the username
    if (username.includes('instagram.com')) {
      try {
        const url = new URL(username)
        const pathname = url.pathname
        username = pathname.replace(/^\/+|\/+$/g, '')
        const parts = username.split(/[\/\?#]/)
        username = parts[0]
      } catch (error) {
        throw new Error('Invalid Instagram URL format')
      }
    }

    // Validate username format
    if (!/^[a-z0-9._]{1,30}$/.test(username)) {
      throw new Error('Invalid Instagram username format')
    }

    return username
  }

  /**
   * Detect page status (not_found, private, or ok)
   */
  private static async detectPageStatus(page: Page): Promise<'not_found' | 'private' | 'ok'> {
    const bodyText = await page.locator('body').innerText()
    const normalized = bodyText.replace(/\s+/g, ' ').trim()

    // Profile not found
    if (
      /Profile isn't available/i.test(normalized) &&
      /link may be broken|profile may have been removed/i.test(normalized)
    ) {
      return 'not_found'
    }

    // Private profile
    if (/This profile is private/i.test(normalized)) {
      return 'private'
    }

    return 'ok'
  }

  /**
   * Extract private profile data
   */
  private static async extractPrivateProfileData(
    page: Page,
    username: string,
    profileUrl: string
  ): Promise<InstagramProfile> {
    const profilePicture = await page
      .locator('img[alt*="profile picture" i]')
      .first()
      .getAttribute('src')
      .catch(() => null)

    const followers = await this.getStat(page, 'followers')
    const following = await this.getStat(page, 'following')

    return {
      status: 'private',
      username: username,
      profileUrl,
      displayName: null,
      bio: null,
      profilePicture,
      followers,
      following,
      verified: false,
      category: null,
      accountType: 'unknown',
      totalMediaFound: 0,
      posts: [],
      reels: [],
    }
  }

  /**
   * Extract public profile data with top 10 media items
   */
  private static async extractPublicProfileData(
    page: Page,
    username: string,
    profileUrl: string
  ): Promise<InstagramProfile> {
    // Username
    const usernameElement = page
      .locator('h1, h2')
      .filter({
        hasText: new RegExp(username, 'i'),
      })
      .first()

    const displayedUsername = this.cleanText(
      await usernameElement.innerText().catch(() => username)
    ) ?? username

    // Profile picture
    const profilePicture = await page
      .locator('img[alt*="profile picture" i]')
      .first()
      .getAttribute('src')
      .catch(() => null)

    // Followers
    const followers = await this.getStat(page, 'followers')

    // Following
    const following = await this.getStat(page, 'following')

    // Verified
    const verified = (await page.locator('svg[aria-label="Verified" i]').count()) > 0

    // Profile text
    const header = page.locator('header').first()
    const headerText = this.cleanText(await header.innerText().catch(() => ''))

    const allHeaderText = headerText
      ?.split('\n')
      .map((x) => x.trim())
      .filter(Boolean) ?? []

    // Category
    let category: string | null = null
    const categoryCandidates = [
      'Artist',
      'Musician',
      'Actor',
      'Public Figure',
      'Digital Creator',
      'Content Creator',
      'Entrepreneur',
      'Blogger',
      'Video Creator',
      'Personal Blog',
    ]

    for (const candidate of categoryCandidates) {
      if (
        allHeaderText.some((text) =>
          text.toLowerCase().includes(candidate.toLowerCase())
        )
      ) {
        category = candidate
        break
      }
    }

    const accountType = category !== null ? 'professional' : 'unknown'

    // Display name
    let displayName: string | null = null
    const ignored = new Set([
      username.toLowerCase(),
      'followers',
      'following',
      'posts',
      'reels',
      'tagged',
    ])

    const possibleText = allHeaderText.filter(
      (text) =>
        !ignored.has(text.toLowerCase()) &&
        !/^\d[\d,.]*[KMB]?$/.test(text) &&
        !/^(follow|following|message|edit profile)$/i.test(text)
    )

    for (const text of possibleText) {
      if (
        text !== username &&
        text.length > 1 &&
        text.length < 100 &&
        !text.includes('•')
      ) {
        displayName = text
        break
      }
    }

    // Extract top 10 media items
    const media = await this.extractTopMedia(page, username, this.MAX_MEDIA_ITEMS)
    const posts = media.filter((item) => item.type === 'post')
    const reels = media.filter((item) => item.type === 'reel')

    return {
      status: 'ok',
      username: displayedUsername,
      profileUrl,
      displayName,
      bio: null,
      profilePicture,
      followers,
      following,
      verified,
      category,
      accountType,
      totalMediaFound: media.length,
      posts,
      reels,
    }
  }

  /**
   * Extract top N media items
   */
  private static async extractTopMedia(
    page: Page,
    username: string,
    limit: number
  ): Promise<InstagramMedia[]> {
    const result = new Map<string, InstagramMedia>()

    const links = page.locator(
      `a[href*="/${username}/p/"], a[href*="/${username}/reel/"]`
    )

    const count = await links.count()
    const itemsToProcess = Math.min(count, limit)

    for (let i = 0; i < itemsToProcess; i++) {
      const link = links.nth(i)

      const href = await link.getAttribute('href')
      if (!href) continue

      const shortcode = this.extractShortcode(href)
      if (!shortcode) continue

      const type = href.includes('/reel/') ? 'reel' : 'post'
      const url = this.normalizeUrl(href)

      if (result.has(shortcode)) continue

      const image = link.locator('img').first()
      const thumbnail = await image.getAttribute('src').catch(() => null)
      const alt = await image.getAttribute('alt').catch(() => null)

      result.set(shortcode, {
        id: shortcode,
        type,
        url,
        shortcode,
        thumbnail,
        alt,
      })
    }

    return [...result.values()]
  }

  /**
   * Get follower/following count
   */
  private static async getStat(
    page: Page,
    type: 'followers' | 'following'
  ): Promise<number | null> {
    const locator = page.locator('a').filter({
      hasText: new RegExp(`\\b${type}\\b`, 'i'),
    })

    const count = await locator
      .first()
      .locator('span')
      .first()
      .getAttribute('title')
      .catch(() => null)

    if (count) {
      return this.parseCount(count)
    }

    const text = await locator.first().innerText().catch(() => '')
    const match = text.match(/([\d,.]+(?:\s*[KMB])?)\s+followers/i)

    if (type === 'followers' && match) {
      return this.parseCount(match[1])
    }

    const followingMatch = text.match(/([\d,.]+(?:\s*[KMB])?)\s+following/i)

    if (type === 'following' && followingMatch) {
      return this.parseCount(followingMatch[1])
    }

    return null
  }

  /**
   * Parse count with K/M/B suffixes
   */
  private static parseCount(value: string | null): number | null {
    if (!value) return null

    const normalized = value.trim().replace(/,/g, '').toUpperCase()
    const match = normalized.match(/^([\d.]+)\s*([KMB])?$/)

    if (!match) {
      const direct = Number(normalized.replace(/[^\d]/g, ''))
      return Number.isFinite(direct) ? direct : null
    }

    const number = Number(match[1])
    const suffix = match[2]

    if (!Number.isFinite(number)) return null

    if (suffix === 'K') return Math.round(number * 1_000)
    if (suffix === 'M') return Math.round(number * 1_000_000)
    if (suffix === 'B') return Math.round(number * 1_000_000_000)

    return Math.round(number)
  }

  /**
   * Extract shortcode from URL
   */
  private static extractShortcode(href: string): string | null {
    const match = href.match(/\/(?:p|reel)\/([^/?#]+)/)
    return match?.[1] ?? null
  }

  /**
   * Normalize URL
   */
  private static normalizeUrl(href: string): string {
    if (href.startsWith('http')) {
      return href
    }
    return new URL(href, 'https://www.instagram.com').href
  }

  /**
   * Clean text
   */
  private static cleanText(value: string | null | undefined): string | null {
    if (!value) return null
    const cleaned = value.replace(/\s+/g, ' ').trim()
    return cleaned || null
  }
}