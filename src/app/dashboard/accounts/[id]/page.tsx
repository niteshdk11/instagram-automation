'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import toast from 'react-hot-toast'

interface MediaItem {
  id: string
  externalMediaId: string
  permalink: string
  mediaType: 'POST' | 'REEL'
  thumbnailUrl: string
  publishedAt: string | null
  firstSeenAt: string
}

interface Account {
  id: string
  username: string
  displayName?: string
  profileImageUrl?: string
  followerCount?: number
  followingCount?: number
  bio?: string
  verified?: boolean
  category?: string
  monitoringEnabled: boolean
  monitorPosts: boolean
  monitorReels: boolean
  lastCheckedAt?: string
}

interface FetchedPost {
  id: string
  url: string
  type: 'post' | 'reel'
}

export default function AccountDetailPage() {
  const params = useParams()
  const router = useRouter()
  const accountId = params.id as string

  const [account, setAccount] = useState<Account | null>(null)
  const [media, setMedia] = useState<MediaItem[]>([])
  const [fetchedPosts, setFetchedPosts] = useState<FetchedPost[]>([])
  const [loading, setLoading] = useState(true)
  const [fetchingPosts, setFetchingPosts] = useState(false)

  useEffect(() => {
    loadAccountData()
  }, [accountId])

  // Auto-fetch posts when account loads
  useEffect(() => {
    if (account && !fetchingPosts && fetchedPosts.length === 0) {
      handleFetchPosts()
    }
  }, [account])

  const loadAccountData = async () => {
    try {
      setLoading(true)

      // Load account details
      const accountResponse = await fetch(`/api/accounts/${accountId}`)
      if (!accountResponse.ok) {
        throw new Error('Failed to load account')
      }
      const accountData = await accountResponse.json()
      setAccount(accountData)

      // Load media
      const mediaResponse = await fetch(`/api/accounts/${accountId}/media`)
      if (mediaResponse.ok) {
        const mediaData = await mediaResponse.json()
        setMedia(mediaData)
      }
    } catch (error) {
      console.error('Error loading account:', error)
      toast.error('Failed to load account details')
    } finally {
      setLoading(false)
    }
  }

  const formatNumber = (num?: number) => {
    if (!num) return '0'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  const handleOpenInstagram = (permalink: string) => {
    window.open(permalink, '_blank')
  }

  const handleFetchPosts = useCallback(async () => {
    if (!account) return

    setFetchingPosts(true)
    try {
      const response = await fetch('/api/instagram/fetch-posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: account.username })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch posts')
      }

      setFetchedPosts(data.posts)
      toast.success(`Fetched ${data.posts.length} posts/reels`)
    } catch (error) {
      console.error('Error fetching posts:', error)
      toast.error('Failed to fetch posts')
    } finally {
      setFetchingPosts(false)
    }
  }, [account])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
        <Sidebar />
        <div className="ml-64 p-8">
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00e599]"></div>
            <span className="ml-3 text-[#8a8f98]">Loading account details...</span>
          </div>
        </div>
      </div>
    )
  }

  if (!account) {
    return (
      <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
        <Sidebar />
        <div className="ml-64 p-8">
          <div className="text-center py-12">
            <p className="text-[#8a8f98]">Account not found</p>
            <button
              onClick={() => router.push('/dashboard/accounts')}
              className="mt-4 px-4 py-2 bg-[#00e599] text-black font-semibold text-sm rounded-lg hover:bg-[#00c784]"
            >
              Back to Accounts
            </button>
          </div>
        </div>
      </div>
    )
  }

  const posts = media.filter(m => m.mediaType === 'POST')
  const reels = media.filter(m => m.mediaType === 'REEL')
  const fetchedPostsList = fetchedPosts.filter(p => p.type === 'post')
  const fetchedReelsList = fetchedPosts.filter(p => p.type === 'reel')

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
      <Sidebar />

      <div className="ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          {/* Back Button */}
          <button
            onClick={() => router.push('/dashboard/accounts')}
            className="mb-6 text-sm text-[#8a8f98] hover:text-white transition-colors"
          >
            ← Back to Accounts
          </button>

          {/* Profile Info Section - Same styling as AddAccountModal */}
          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm mb-6">
            <div className="text-center py-3 bg-[#16181d] border border-[#22252b] rounded-lg p-6">
              <div className="flex justify-center mb-2">
                {account.profileImageUrl && (
                  <img
                    src={account.profileImageUrl}
                    alt={account.displayName || account.username}
                    className="w-20 h-20 rounded-full object-cover border border-[#2a2d35]"
                  />
                )}
              </div>
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <p className="text-lg font-semibold text-white">@{account.username}</p>
                {account.verified && (
                  <span className="text-[#00e599] text-sm">✓</span>
                )}
              </div>
              {account.displayName && (
                <p className="text-sm text-[#8a8f98]">{account.displayName}</p>
              )}
              {account.category && (
                <p className="text-xs text-[#5c6068]">{account.category}</p>
              )}
              <div className="flex justify-center gap-6 mt-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-white">{formatNumber(account.followerCount)}</div>
                  <div className="text-xs text-[#5c6068]">Followers</div>
                </div>
                <div className="w-px bg-[#2a2d35]"></div>
                <div className="text-center">
                  <div className="text-lg font-bold text-white">{formatNumber(account.followingCount)}</div>
                  <div className="text-xs text-[#5c6068]">Following</div>
                </div>
              </div>
              {account.bio && (
                <p className="text-sm text-[#c0c4cc] mt-3 italic line-clamp-2">{account.bio}</p>
              )}
            </div>
          </div>

          {/* Fetched Posts & Reels Combined Section */}
          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm mb-6">
            {fetchingPosts ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#00e599]"></div>
                <span className="ml-3 text-[#8a8f98]">Loading posts...</span>
              </div>
            ) : fetchedPosts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {fetchedPosts.map((item) => (
                  <div
                    key={item.id}
                    className="relative group cursor-pointer"
                    onClick={() => handleOpenInstagram(`https://www.instagram.com/${account.username}/${item.type === 'reel' ? 'reel' : 'p'}/${item.id}/`)}
                  >
                    <img
                      src={item.url}
                      alt={item.type}
                      className="w-full aspect-square object-cover rounded-lg border border-[#2a2d35]"
                    />
                    <div className="absolute top-2 right-2 bg-black/70 px-2 py-1 rounded text-xs text-white font-medium">
                      {item.type === 'reel' ? 'Reel' : 'Post'}
                    </div>
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                      <span className="text-white text-sm">Open on Instagram</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#8a8f98]">No posts found</p>
            )}
          </div>

          {/* Database Posts Section */}
          {account.monitorPosts && posts.length > 0 && (
            <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm mb-6">
              <h2 className="text-lg font-semibold text-white mb-4">Monitored Posts</h2>
              <div className="grid grid-cols-3 gap-4">
                {posts.map((item) => (
                  <div
                    key={item.id}
                    className="relative group cursor-pointer"
                    onClick={() => handleOpenInstagram(item.permalink)}
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt="Post"
                      className="w-full aspect-square object-cover rounded-lg border border-[#2a2d35]"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                      <span className="text-white text-sm">Open on Instagram</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Database Reels Section */}
          {account.monitorReels && reels.length > 0 && (
            <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-white mb-4">Monitored Reels</h2>
              <div className="grid grid-cols-3 gap-4">
                {reels.map((item) => (
                  <div
                    key={item.id}
                    className="relative group cursor-pointer"
                    onClick={() => handleOpenInstagram(item.permalink)}
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt="Reel"
                      className="w-full aspect-square object-cover rounded-lg border border-[#2a2d35]"
                    />
                    <div className="absolute top-2 right-2 bg-black/70 px-2 py-1 rounded text-xs text-white">
                      Reel
                    </div>
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                      <span className="text-white text-sm">Open on Instagram</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
