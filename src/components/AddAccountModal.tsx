'use client'

import { useState, useEffect } from 'react'
import { Lock, X, CheckCircle } from 'lucide-react'

interface AddAccountModalProps {
  isOpen: boolean
  onClose: () => void
  onAdd: (username: string, profileData?: AccountPreview) => void
  loading?: boolean
  existingAccounts?: string[] // Array of existing usernames
}

interface AccountPreview {
  username: string
  displayName?: string
  profileImageUrl?: string
  followerCount?: number
  followingCount?: number
  bio?: string
  verified?: boolean
  category?: string
  status?: 'ok' | 'private' | 'not_found'
}

export default function AddAccountModal({ isOpen, onClose, onAdd, loading, existingAccounts = [] }: AddAccountModalProps) {
  const [username, setUsername] = useState('')
  const [accountPreview, setAccountPreview] = useState<AccountPreview | null>(null)
  const [fetching, setFetching] = useState(false)
  const [error, setError] = useState('')
  const [isDuplicate, setIsDuplicate] = useState(false)

  const sanitizeUsername = (value: string): string => {
    // Convert to lowercase first, then only allow lowercase letters, numbers, underscores, and periods
    const lowercased = value.toLowerCase()
    return lowercased.replace(/[^a-z0-9_.]/g, '')
  }

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = sanitizeUsername(e.target.value)
    setUsername(sanitized)
  }

  const validateUsername = (username: string): { valid: boolean; error?: string } => {
    if (!username.trim()) {
      return { valid: false, error: 'Username is required' }
    }

    if (username.length > 30) {
      return { valid: false, error: 'Username must be 30 characters or less' }
    }

    if (username.length < 1) {
      return { valid: false, error: 'Username is too short' }
    }

    return { valid: true }
  }

  // Clear preview when modal closes
  useEffect(() => {
    if (!isOpen) {
      setUsername('')
      setAccountPreview(null)
      setError('')
      setIsDuplicate(false)
    }
  }, [isOpen])

  // Check for duplicate when account preview changes
  useEffect(() => {
    if (accountPreview && accountPreview.status === 'ok') {
      const cleanUsername = accountPreview.username.toLowerCase()
      const isAccountDuplicate = existingAccounts.some(
        existing => existing.toLowerCase() === cleanUsername
      )
      setIsDuplicate(isAccountDuplicate)
    } else {
      setIsDuplicate(false)
    }
  }, [accountPreview, existingAccounts])

  const handleFetchAccount = async () => {
    const validation = validateUsername(username)
    if (!validation.valid) {
      setError(validation.error || 'Invalid username')
      return
    }

    setFetching(true)
    setError('')
    setAccountPreview(null)

    try {
      const response = await fetch('/api/instagram/fetch-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username })
      })

      const data = await response.json()

      if (!response.ok) {
        if (data.code === 'PROFILE_NOT_FOUND') {
          setAccountPreview({
            username: data.username,
            status: 'not_found'
          })
          setError('Please ensure your account is public or try another username')
        } else if (data.code === 'PRIVATE_PROFILE') {
          setAccountPreview({
            username: data.profileData.username,
            displayName: data.profileData.displayName,
            profileImageUrl: data.profileData.profilePicture,
            followerCount: data.profileData.followers,
            followingCount: data.profileData.following,
            status: 'private'
          })
          setError('Please ensure your account is public or try another username')
        } else if (data.code === 'INVALID_USERNAME') {
          setError('Invalid Instagram username format')
        } else {
          setError(data.error || 'Failed to fetch profile')
        }
      } else {
        // Check if the response data indicates private or not found status
        if (data.success && data.data) {
          if (data.data.isNotFound) {
            setAccountPreview({
              username: data.data.username,
              status: 'not_found'
            })
            setError('Instagram profile not found. Please check the username and try again.')
          } else if (data.data.isPrivate) {
            setAccountPreview({
              username: data.data.username,
              displayName: data.data.displayName,
              profileImageUrl: data.data.profilePic,
              followerCount: data.data.followers,
              followingCount: data.data.following,
              status: 'private'
            })
            setError('This account is private. Automation is not available for private accounts.')
          } else {
            setAccountPreview({
              username: data.data.username,
              displayName: data.data.displayName,
              profileImageUrl: data.data.profilePic,
              followerCount: data.data.followers,
              followingCount: data.data.following,
              bio: data.data.bio,
              verified: data.data.verified,
              category: data.data.category,
              status: 'ok'
            })
          }
        } else {
          setAccountPreview({
            ...data.profile,
            status: 'ok'
          })
        }
      }
    } catch (error: any) {
      setError('Failed to fetch profile. Please try again.')
      console.error('Error:', error)
    } finally {
      setFetching(false)
    }
  }

  const handleSaveAccount = () => {
    if (accountPreview && accountPreview.status === 'ok') {
      onAdd(accountPreview.username, accountPreview)
      setUsername('')
      setAccountPreview(null)
      setError('')
    }
  }

  const formatNumber = (num?: number) => {
    if (!num) return '0'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  const canSave = accountPreview && accountPreview.status === 'ok'
  const accountVisible = accountPreview && accountPreview.status === 'ok'

  // Early return after all hooks - this fixes the React Hooks error
  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-4 lg:p-6 w-full max-w-md shadow-2xl text-[#f4f4f6] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-white">Add Instagram Account</h2>
          <button
            onClick={onClose}
            className="text-[#8a8f98] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Username Input */}
        <div className="mb-4">
          <label htmlFor="username" className="block text-xs font-medium text-[#c0c4cc] mb-1.5">
            Instagram Username
          </label>
          <div className="flex gap-3">
            <input
              id="username"
              type="text"
              value={username}
              onChange={handleUsernameChange}
              placeholder="username"
              className="flex-1 px-3.5 py-2.5 bg-[#18191c] border border-[#2a2d35] rounded-lg text-white placeholder-[#5c6068] focus:outline-none focus:border-[#00e599] focus:ring-1 focus:ring-[#00e599]/30 text-sm"
              disabled={loading}
              autoFocus
              spellCheck={false}
            />
            <button
              onClick={handleFetchAccount}
              disabled={fetching || loading}
              className="px-4 py-2.5 bg-[#00e599] text-black font-semibold text-sm rounded-lg hover:bg-[#00c784] disabled:opacity-50 transition-all shadow-[0_0_15px_rgba(0,229,153,0.15)]"
            >
              {fetching ? 'Searching...' : 'Search'}
            </button>
          </div>
          <p className="text-xs text-[#5c6068] mt-1">
            Enter the Instagram username without @
          </p>
        </div>

        {/* Error Message */}
        {error && !accountPreview && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
            <p className="text-xs text-red-400">{error}</p>
          </div>
        )}

        {/* Account Preview */}
        {accountPreview && (
          <div className="mb-4 border-t border-[#22252b] pt-4">
            {accountPreview.status === 'not_found' && (
              <div className="text-center py-4">
                <div className="text-3xl mb-2">❌</div>
                <p className="text-sm text-[#8a8f98]">Profile not found</p>
              </div>
            )}

            {accountPreview.status === 'private' && (
              <div className="text-center py-4">
                <div className="flex justify-center mb-3">
                  {accountPreview.profileImageUrl && (
                    <img
                      src={accountPreview.profileImageUrl}
                      alt={accountPreview.username}
                      className="w-16 h-16 rounded-full object-cover border border-[#2a2d35]"
                    />
                  )}
                </div>
                <div className="text-3xl mb-2">🔒</div>
                <p className="text-sm font-semibold text-white">@{accountPreview.username}</p>
                <div className="flex justify-center gap-6 mt-3">
                  <div className="text-center">
                    <div className="text-lg font-bold text-white">{formatNumber(accountPreview.followerCount)}</div>
                    <div className="text-xs text-[#5c6068]">Followers</div>
                  </div>
                  <div className="w-px bg-[#2a2d35]"></div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-white">{formatNumber(accountPreview.followingCount)}</div>
                    <div className="text-xs text-[#5c6068]">Following</div>
                  </div>
                </div>
                <div className="mt-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                  <p className="text-xs text-amber-300">
                    This account is private and cannot be monitored
                  </p>
                </div>
              </div>
            )}

            {accountPreview.status === 'ok' && (
              <div className="text-center py-3 bg-[#16181d] border border-[#22252b] rounded-lg p-4">
                <div className="flex justify-center mb-2">
                  {accountPreview.profileImageUrl && (
                    <img
                      src={accountPreview.profileImageUrl}
                      alt={accountPreview.displayName || accountPreview.username}
                      className="w-16 h-16 rounded-full object-cover border border-[#2a2d35]"
                    />
                  )}
                </div>
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <p className="text-sm font-semibold text-white">@{accountPreview.username}</p>
                  {accountPreview.verified && (
                    <span className="text-[#00e599] text-xs">✓</span>
                  )}
                </div>
                {accountPreview.displayName && (
                  <p className="text-xs text-[#8a8f98]">{accountPreview.displayName}</p>
                )}
                {accountPreview.category && (
                  <p className="text-xs text-[#5c6068]">{accountPreview.category}</p>
                )}
                <div className="flex justify-center gap-6 mt-3">
                  <div className="text-center">
                    <div className="text-lg font-bold text-white">{formatNumber(accountPreview.followerCount)}</div>
                    <div className="text-xs text-[#5c6068]">Followers</div>
                  </div>
                  <div className="w-px bg-[#2a2d35]"></div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-white">{formatNumber(accountPreview.followingCount)}</div>
                    <div className="text-xs text-[#5c6068]">Following</div>
                  </div>
                </div>
                {accountPreview.bio && (
                  <p className="text-xs text-[#c0c4cc] mt-2 italic line-clamp-2">{accountPreview.bio}</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        {accountVisible && (
          <div className="flex gap-3">
            {isDuplicate ? (
              <button
                disabled
                className="flex-1 px-4 py-2 bg-[#1e2025] text-[#5c6068] text-sm font-medium rounded-lg cursor-not-allowed border border-[#2a2d35]"
              >
                Account Already Added
              </button>
            ) : (
              <button
                onClick={handleSaveAccount}
                className="flex-1 px-4 py-2.5 bg-[#00e599] text-black text-sm font-semibold rounded-lg hover:bg-[#00c784] disabled:opacity-50 transition-all shadow-[0_0_15px_rgba(0,229,153,0.15)]"
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Save Account'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}