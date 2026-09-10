export interface InstagramProfile {
  status: 'ok' | 'private' | 'not_found' | 'error'
  username: string | null
  profileUrl: string
  displayName: string | null
  bio: string | null
  profilePicture: string | null
  followers: number | null
  following: number | null
  verified: boolean
  category: string | null
  accountType: 'professional' | 'personal' | 'unknown'
  totalMediaFound: number
  posts: InstagramMedia[]
  reels: InstagramMedia[]
}

export interface InstagramMedia {
  id: string
  type: 'post' | 'reel'
  url: string
  shortcode: string
  thumbnail: string | null
  alt: string | null
}

export interface InstagramProfileWithMedia extends InstagramProfile { }

export class InstagramPublicDataError extends Error {
  constructor(message: string, public code: string) {
    super(message)
    this.name = 'InstagramPublicDataError'
  }
}