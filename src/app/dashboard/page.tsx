'use client'

import { useState, useEffect } from 'react'
import AuthHeader from '@/components/AuthHeader'

interface MediaItem {
  id: string
  externalMediaId: string
  permalink: string
  mediaType: 'POST' | 'REEL'
  thumbnailUrl?: string
  publishedAt?: string
  firstSeenAt: string
}

interface ProfileData {
  id: string
  username: string
  profileUrl: string
  displayName?: string
  profileImageUrl?: string
  followerCount?: number
  followingCount?: number
  bio?: string
  monitoringEnabled: boolean
  monitorPosts: boolean
  monitorReels: boolean
  lastCheckedAt?: string
  lastSuccessfulCheckAt?: string
  lastError?: string
  isPrivate?: boolean
  verified?: boolean
  category?: string
}

interface MonitoringEvent {
  id: string
  eventType: string
  detectedAt: string
  notificationStatus: string
  notificationSentAt?: string
  profile: {
    username: string
    displayName?: string
  }
  media?: {
    mediaType: string
    permalink: string
    thumbnailUrl?: string
  }
}

export default function DashboardPage() {
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [media, setMedia] = useState<MediaItem[]>([])
  const [events, setEvents] = useState<MonitoringEvent[]>([])
  const [loadingEvents, setLoadingEvents] = useState(false)
  const [profileStatus, setProfileStatus] = useState<'ok' | 'private' | 'not_found' | null>(null)

  // Load monitoring events on mount
  useEffect(() => {
    loadEvents()
  }, [])

  const loadEvents = async () => {
    setLoadingEvents(true)
    try {
      const response = await fetch('/api/monitoring/events')
      const data = await response.json()
      if (response.ok) {
        setEvents(data.events || [])
      }
    } catch (error) {
      console.error('Failed to load events:', error)
    } finally {
      setLoadingEvents(false)
    }
  }

  const handleFetchProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    setProfileStatus(null)

    try {
      const response = await fetch('/api/instagram/fetch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      })

      const data = await response.json()

      if (!response.ok) {
        if (data.code === 'PROFILE_NOT_FOUND') {
          setProfileStatus('not_found')
          setError('Instagram profile not found. Please check the username and try again.')
        } else if (data.code === 'PRIVATE_PROFILE') {
          setProfileStatus('private')
          setError('This account is private. Automation is not available for private accounts.')
        } else {
          throw new Error(data.error || 'Failed to fetch profile')
        }
        setLoading(false)
        return
      }

      setProfileStatus(data.status || 'ok')
      setProfile(data.profile)
      setMedia(data.media || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch profile')
    } finally {
      setLoading(false)
    }
  }

  const formatNumber = (num?: number) => {
    if (!num) return 'N/A'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <AuthHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Dashboard</h2>
          <p className="mt-1 text-sm text-gray-600">
            Monitor Instagram profiles for new content
          </p>
        </div>

        {/* Add Instagram Profile */}
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Add Instagram Profile
          </h3>
          <form onSubmit={handleFetchProfile} className="space-y-4">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
                Instagram username or profile URL
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="@username or https://www.instagram.com/username/"
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border text-gray-900 placeholder-gray-400"
                required
              />
            </div>

            {error && (
              <div className="text-red-600 text-sm">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? 'Fetching...' : 'Fetch Profile'}
            </button>
          </form>
        </div>

        {/* Profile Card */}
        {profile && profileStatus === 'private' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <div className="flex items-center space-x-2 mb-4">
              <span className="text-2xl">🔒</span>
              <h3 className="text-lg font-medium text-gray-900">
                Private Profile
              </h3>
            </div>
            <div className="flex items-start space-x-4">
              {profile.profileImageUrl && (
                <img
                  src={profile.profileImageUrl}
                  alt={profile.displayName || profile.username}
                  className="w-20 h-20 rounded-full object-cover"
                />
              )}
              <div className="flex-1">
                <h4 className="text-xl font-semibold text-gray-900">
                  @{profile.username}
                </h4>
                {profile.displayName && (
                  <p className="text-gray-600">{profile.displayName}</p>
                )}
                <div className="mt-2 flex space-x-6 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">{formatNumber(profile.followerCount)}</span>
                    <span className="ml-1">Followers</span>
                  </div>
                  <div>
                    <span className="font-medium">{formatNumber(profile.followingCount)}</span>
                    <span className="ml-1">Following</span>
                  </div>
                </div>
                {profile.bio && (
                  <p className="mt-2 text-sm text-gray-600">{profile.bio}</p>
                )}
              </div>
            </div>
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
              <p className="text-sm text-yellow-800">
                This account is private. Posts and reels cannot be fetched. Automation is not available for private accounts.
              </p>
            </div>
          </div>
        )}

        {profileStatus === 'not_found' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <div className="flex items-center space-x-2 mb-4">
              <span className="text-2xl">❌</span>
              <h3 className="text-lg font-medium text-gray-900">
                Profile Not Found
              </h3>
            </div>
            <div className="p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-800">
                Instagram profile not found. Please check the username and try again.
              </p>
            </div>
          </div>
        )}

        {profile && profileStatus === 'ok' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Profile Information
            </h3>
            <div className="flex items-start space-x-4">
              {profile.profileImageUrl && (
                <img
                  src={profile.profileImageUrl}
                  alt={profile.displayName || profile.username}
                  className="w-20 h-20 rounded-full object-cover"
                />
              )}
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <h4 className="text-xl font-semibold text-gray-900">
                    @{profile.username}
                  </h4>
                  {profile.verified && (
                    <span className="text-blue-500 text-sm">✓ Verified</span>
                  )}
                </div>
                {profile.displayName && (
                  <p className="text-gray-600">{profile.displayName}</p>
                )}
                {profile.category && (
                  <p className="text-sm text-gray-500">{profile.category}</p>
                )}
                <div className="mt-2 flex space-x-6 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">{formatNumber(profile.followerCount)}</span>
                    <span className="ml-1">Followers</span>
                  </div>
                  <div>
                    <span className="font-medium">{formatNumber(profile.followingCount)}</span>
                    <span className="ml-1">Following</span>
                  </div>
                </div>
                {profile.bio && (
                  <p className="mt-2 text-sm text-gray-600">{profile.bio}</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Recent Content */}
        {profile && profileStatus === 'ok' && media.length > 0 && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Recent Content (Top 10)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {media.map((item) => (
                <div key={item.id} className="border rounded-lg overflow-hidden">
                  {item.thumbnailUrl && (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.mediaType}
                      className="w-full h-48 object-cover"
                    />
                  )}
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-900">
                        {item.mediaType}
                      </span>
                      {item.publishedAt && (
                        <span className="text-xs text-gray-500">
                          {new Date(item.publishedAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <a
                      href={item.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center text-sm text-indigo-600 hover:text-indigo-900"
                    >
                      View
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {profile && profileStatus === 'ok' && media.length === 0 && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Recent Content
            </h3>
            <p className="text-sm text-gray-600">
              No posts or reels found on this profile.
            </p>
          </div>
        )}

        {/* Automation */}
        {profile && profileStatus === 'ok' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Automation
            </h3>

            <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-4">
              <h4 className="text-sm font-medium text-blue-900 mb-2">How it works:</h4>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• System checks the profile every 2 minutes</li>
                <li>• Detects new posts/reels automatically</li>
                <li>• Sends Gmail notification when new content is found</li>
                <li>• No duplicate notifications for same content</li>
              </ul>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-gray-900">Auto Detection</h4>
                  <p className="text-sm text-gray-600">
                    {profile.monitoringEnabled ? 'Monitoring Active' : 'Monitoring Disabled'}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/instagram/update-monitoring', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          profileId: profile.id,
                          monitoringEnabled: !profile.monitoringEnabled
                        })
                      })
                      const data = await response.json()
                      if (response.ok) {
                        setProfile({ ...profile, monitoringEnabled: data.profile.monitoringEnabled })
                      }
                    } catch (error) {
                      console.error('Failed to update monitoring:', error)
                    }
                  }}
                  className={`px-4 py-2 rounded-md text-sm font-medium ${profile.monitoringEnabled
                    ? 'bg-green-600 text-white hover:bg-green-700'
                    : 'bg-gray-200 text-gray-900 hover:bg-gray-300'
                    }`}
                >
                  {profile.monitoringEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Monitor</h4>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={profile.monitorPosts}
                      onChange={async (e) => {
                        try {
                          const response = await fetch('/api/instagram/update-monitoring', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              profileId: profile.id,
                              monitorPosts: e.target.checked
                            })
                          })
                          const data = await response.json()
                          if (response.ok) {
                            setProfile({ ...profile, monitorPosts: data.profile.monitorPosts })
                          }
                        } catch (error) {
                          console.error('Failed to update monitoring:', error)
                        }
                      }}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="ml-2">
                      <span className="text-sm text-gray-700">Posts</span>
                      <p className="text-xs text-gray-500">Static photos and carousels</p>
                    </div>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={profile.monitorReels}
                      onChange={async (e) => {
                        try {
                          const response = await fetch('/api/instagram/update-monitoring', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              profileId: profile.id,
                              monitorReels: e.target.checked
                            })
                          })
                          const data = await response.json()
                          if (response.ok) {
                            setProfile({ ...profile, monitorReels: data.profile.monitorReels })
                          }
                        } catch (error) {
                          console.error('Failed to update monitoring:', error)
                        }
                      }}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="ml-2">
                      <span className="text-sm text-gray-700">Reels</span>
                      <p className="text-xs text-gray-500">Short videos (15-60 seconds)</p>
                    </div>
                  </label>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Check Frequency</h4>
                <p className="text-sm text-gray-600">
                  Every 2 minutes
                </p>
              </div>

              {profile.lastCheckedAt && (
                <div className="border-t pt-4">
                  <p className="text-sm text-gray-600">
                    Last checked: {new Date(profile.lastCheckedAt).toLocaleString()}
                  </p>
                  {profile.lastSuccessfulCheckAt && (
                    <p className="text-sm text-gray-600">
                      Last successful check: {new Date(profile.lastSuccessfulCheckAt).toLocaleString()}
                    </p>
                  )}
                  {profile.lastError && (
                    <p className="text-sm text-red-600">
                      Last error: {profile.lastError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {profile && profileStatus === 'private' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Automation
            </h3>
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-md">
              <p className="text-sm text-gray-600">
                Automation is not available for private profiles.
              </p>
            </div>
          </div>
        )}

        {profileStatus === 'not_found' && (
          <div className="bg-white shadow rounded-lg p-6 mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Automation
            </h3>
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-md">
              <p className="text-sm text-gray-600">
                Automation is not available for non-existent profiles.
              </p>
            </div>
          </div>
        )}

        {/* Activity */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Activity
          </h3>
          {loadingEvents ? (
            <p className="text-sm text-gray-600">Loading activity...</p>
          ) : events.length === 0 ? (
            <p className="text-sm text-gray-600">
              No activity yet. Enable monitoring to see detection events.
            </p>
          ) : (
            <div className="space-y-4">
              {events.map((event) => (
                <div key={event.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">
                        New {event.media?.mediaType || 'Content'} Detected
                      </h4>
                      <p className="text-sm text-gray-600">
                        @{event.profile.username}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(event.detectedAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-1 text-xs rounded-full ${event.notificationStatus === 'sent'
                        ? 'bg-green-100 text-green-800'
                        : event.notificationStatus === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                        }`}>
                        {event.notificationStatus}
                      </span>
                    </div>
                  </div>
                  {event.media && (
                    <div className="mt-3">
                      <a
                        href={event.media.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-900"
                      >
                        View {event.media.mediaType}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}