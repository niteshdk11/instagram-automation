import type { Page } from 'playwright'

export interface MediaItem {
  id: string
  type: 'post' | 'reel'
  url: string
  thumbnail: string | null
}

export function profilePostLinks(username: string) {
  return [
    'main article a[href*="/p/"]',
    'main article a[href*="/reel/"]',
    'a._a6hd[href*="/p/"]',
    'a._a6hd[href*="/reel/"]',
    'a[href*="/' + username + '/p/"]',
    'a[href*="/' + username + '/reel/"]'
  ].join(', ')
}

export async function extractMedia(page: Page, username: string): Promise<MediaItem[]> {
  const links = await page.locator(profilePostLinks(username)).evaluateAll(anchors => anchors.map(anchor => ({
    href: anchor.getAttribute('href'),
    thumbnail: anchor.querySelector('img')?.getAttribute('src') ?? null
  })))

  const posts = new Map<string, MediaItem>()
  for (const { href, thumbnail } of links) {
    if (!href) continue
    const url = URL.parse(href, 'https://www.instagram.com')
    if (url?.origin !== 'https://www.instagram.com') continue
    const match = url.pathname.match(/^\/(?:(\w[\w.]*)\/)?(p|reel)\/([A-Za-z0-9_-]+)\/?$/)
    if (!match) continue
    const [, owner, kind, id] = match
    if ((owner && owner.toLowerCase() !== username) || posts.has(id)) continue
    posts.set(id, { id, type: kind === 'reel' ? 'reel' : 'post', url: url.origin + url.pathname, thumbnail })
  }
  return [...posts.values()]
}
