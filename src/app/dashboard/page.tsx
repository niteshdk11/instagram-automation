'use client'

import { useState } from 'react'
import Sidebar from '@/components/Sidebar'
import Link from 'next/link'

interface MediaItem {
  id: string
  externalMediaId: string
  permalink: string
  mediaType: 'POST' | 'REEL'
  thumbnailUrl?: string
  publishedAt?: string
  firstSeenAt: string
}

export default function Dashboard() {
  const [searchUsername, setSearchUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [profileStatus, setProfileStatus] = useState<'ok' | 'private' | 'not_found' | null>(null)
  const [previewProfile, setPreviewProfile] = useState<any>(null)
  const [media, setMedia] = useState<MediaItem[]>([])

  const handleSearchProfile = async () => {
    if (!searchUsername.trim()) return

    setLoading(true)
    setError('')
    setPreviewProfile(null)
    setProfileStatus(null)
    setMedia([])

    try {
      const response = await fetch('/api/instagram/fetch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: searchUsername })
      })

      const data = await response.json()

      if (!response.ok) {
        if (data.code === 'PROFILE_NOT_FOUND') {
          setProfileStatus('not_found')
          setError('Instagram profile not found. Please check the username and try again.')
        } else if (data.code === 'PRIVATE_PROFILE') {
          setProfileStatus('private')
          setPreviewProfile(data.profileData)
          setError('This account is private. Automation is not available for private accounts.')
        } else {
          throw new Error(data.error || 'Failed to fetch profile')
        }
        setLoading(false)
        return
      }

      setProfileStatus('ok')
      setPreviewProfile(data.profile)
      setMedia(data.media || [])
    } catch (error) {
      console.error('Error searching profile:', error)
      setError(error instanceof Error ? error.message : 'Failed to fetch Instagram profile')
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

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
      <Sidebar />

      <div className="ml-64 p-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard</h1>
            <p className="text-sm text-[#8a8f98] mt-1">Search and preview Instagram profiles</p>
          </div>

          {/* Search Section */}
          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white mb-3">
              Search Instagram Profile
            </h2>
            <div className="flex gap-3">
              <input
                type="text"
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
                placeholder="@username or https://www.instagram.com/username/"
                className="flex-1 px-3.5 py-2.5 bg-[#141519] border border-[#22242c] rounded-lg text-white placeholder-[#5c6068] focus:outline-none focus:border-[#00e599] focus:ring-1 focus:ring-[#00e599]/30 text-sm transition-all"
                onKeyDown={(e) => e.key === 'Enter' && handleSearchProfile()}
              />
              <button
                onClick={handleSearchProfile}
                disabled={loading}
                className="px-5 py-2.5 bg-[#00e599] text-black font-semibold text-sm rounded-lg hover:bg-[#00c784] disabled:opacity-50 transition-all shadow-[0_0_15px_rgba(0,229,153,0.15)]"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>
            {error && (
              <div className="mt-3 text-sm text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">
                {error}
              </div>
            )}
          </div>

          {/* Preview Section */}
          {previewProfile && (
            <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-white mb-4">
                Profile Preview
              </h2>

              {profileStatus === 'private' && (
                <div className="border-t border-[#1e2026] pt-4">
                  <div className="flex items-start space-x-4">
                    {previewProfile.profilePicture && (
                      <img
                        src={previewProfile.profilePicture}
                        alt={previewProfile.username}
                        className="w-16 h-16 rounded-full object-cover border border-[#22242c]"
                      />
                    )}
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-white">
                        @{previewProfile.username}
                      </h3>
                      <div className="flex gap-6 mt-2">
                        <div className="text-center">
                          <div className="text-lg font-bold text-white">{formatNumber(previewProfile.followers)}</div>
                          <div className="text-xs text-[#5c6068]">Followers</div>
                        </div>
                        <div className="w-px bg-[#2a2d35]"></div>
                        <div className="text-center">
                          <div className="text-lg font-bold text-white">{formatNumber(previewProfile.following)}</div>
                          <div className="text-xs text-[#5c6068]">Following</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                    <p className="text-sm text-amber-300">
                      This account is private. Automation is not available for private accounts.
                    </p>
                  </div>
                </div>
              )}

              {profileStatus === 'ok' && (
                <div className="border-t border-[#1e2026] pt-4">
                  <div className="flex items-start space-x-4">
                    {previewProfile.profileImageUrl && (
                      <img
                        src={previewProfile.profileImageUrl}
                        alt={previewProfile.displayName || previewProfile.username}
                        className="w-16 h-16 rounded-full object-cover border border-[#22242c]"
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="text-lg font-semibold text-white">
                          @{previewProfile.username}
                        </h3>
                        {previewProfile.verified && (
                          <span className="text-[#00e599] text-xs font-semibold px-2 py-0.5 rounded-full bg-[#00e599]/10 border border-[#00e599]/30">✓ Verified</span>
                        )}
                      </div>
                      {previewProfile.displayName && (
                        <p className="text-sm text-[#8a8f98]">{previewProfile.displayName}</p>
                      )}
                      {previewProfile.category && (
                        <p className="text-xs text-[#5c6068] mt-0.5">{previewProfile.category}</p>
                      )}
                      <div className="flex gap-6 mt-2">
                        <div className="text-center">
                          <div className="text-lg font-bold text-white">{formatNumber(previewProfile.followerCount)}</div>
                          <div className="text-xs text-[#5c6068]">Followers</div>
                        </div>
                        <div className="w-px bg-[#2a2d35]"></div>
                        <div className="text-center">
                          <div className="text-lg font-bold text-white">{formatNumber(previewProfile.followingCount)}</div>
                          <div className="text-xs text-[#5c6068]">Following</div>
                        </div>
                      </div>
                      {previewProfile.bio && (
                        <p className="mt-2 text-sm text-[#c0c4cc]">{previewProfile.bio}</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <Link
                      href="/dashboard/accounts"
                      className="px-4 py-2 bg-[#00e599] text-black font-semibold text-sm rounded-lg hover:bg-[#00c784] inline-block shadow-[0_0_15px_rgba(0,229,153,0.15)] transition-all"
                    >
                      Go to Accounts to Add
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Media Grid */}
          {media.length > 0 && (
            <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
              <h2 className="text-base font-semibold text-white mb-4">
                Recent Content
              </h2>
              <div className="grid grid-cols-3 gap-4">
                {media.map((item) => (
                  <div key={item.id} className="relative rounded-lg overflow-hidden border border-[#1e2026] bg-[#141519]">
                    {item.thumbnailUrl && (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.mediaType}
                        className="w-full aspect-square object-cover"
                      />
                    )}
                    <div className="absolute top-2 right-2 bg-black/70 backdrop-blur-sm text-white text-xs px-2 py-0.5 rounded font-mono">
                      {item.mediaType}
                    </div>
                    <div className="p-3">
                      <a
                        href={item.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[#00e599] hover:underline"
                      >
                        View on Instagram →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Links */}
          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
            <h2 className="text-base font-semibold text-white mb-4">
              Quick Actions
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <Link
                href="/dashboard/accounts"
                className="block p-4 bg-[#121316] border border-[#1e2026] rounded-lg hover:border-[#00e599]/40 hover:bg-[#16181d] transition-all group"
              >
                <div className="text-2xl mb-2">👥</div>
                <h3 className="font-semibold text-white group-hover:text-[#00e599] transition-colors">Manage Accounts</h3>
                <p className="text-xs text-[#8a8f98] mt-1">Add and monitor Instagram accounts</p>
              </Link>
              <Link
                href="/dashboard/activity"
                className="block p-4 bg-[#121316] border border-[#1e2026] rounded-lg hover:border-[#00e599]/40 hover:bg-[#16181d] transition-all group"
              >
                <div className="text-2xl mb-2">📊</div>
                <h3 className="font-semibold text-white group-hover:text-[#00e599] transition-colors">View Activity</h3>
                <p className="text-xs text-[#8a8f98] mt-1">Check monitoring events and notifications</p>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}