'use client'

import { useRouter } from 'next/navigation'
import { Users, Trash2, CheckCircle, XCircle } from 'lucide-react'

interface Account {
  id: string
  username: string
  displayName?: string
  profileImageUrl?: string
  followerCount?: number
  followingCount?: number
  monitoringEnabled: boolean
  monitorPosts: boolean
  monitorReels: boolean
  lastCheckedAt?: string
  lastSuccessfulCheckAt?: string
  verified?: boolean
  category?: string
}

interface AccountsListProps {
  accounts: Account[]
  onDelete: (accountId: string) => void
  onToggleMonitoring: (accountId: string, enabled: boolean) => void
  onTogglePosts: (accountId: string, enabled: boolean) => void
  onToggleReels: (accountId: string, enabled: boolean) => void
}

export default function AccountsList({
  accounts,
  onDelete,
  onToggleMonitoring,
  onTogglePosts,
  onToggleReels
}: AccountsListProps) {
  const router = useRouter()

  const formatNumber = (num?: number) => {
    if (!num) return '0'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return num.toString()
  }

  const handleAccountClick = (accountId: string) => {
    router.push(`/dashboard/accounts/${accountId}`)
  }

  return (
    <div className="space-y-4">
      {accounts.length === 0 ? (
        <div className="text-center py-12 text-[#8a8f98]">
          <Users className="w-12 h-12 mx-auto mb-2 text-[#5c6068]" />
          <p className="font-medium text-white">No accounts added yet</p>
          <p className="text-xs text-[#5c6068] mt-1">Click "+ Add Account" to start monitoring an Instagram profile</p>
        </div>
      ) : (
        accounts.map((account) => (
          <div
            key={account.id}
            onClick={() => handleAccountClick(account.id)}
            className="bg-[#121316] border border-[#1e2026] rounded-lg p-4 hover:border-[#2b2e36] transition-all cursor-pointer"
          >
            <div className="flex flex-col sm:flex-row items-start gap-4">
              {/* Profile Picture */}
              {account.profileImageUrl && (
                <img
                  src={account.profileImageUrl}
                  alt={account.displayName || account.username}
                  className="w-12 h-12 rounded-full object-cover border border-[#2a2d35]"
                />
              )}

              {/* Account Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-white truncate">
                    @{account.username}
                  </h3>
                  {account.verified && (
                    <span className="text-[#00e599] text-xs font-semibold px-1.5 py-0.5 rounded bg-[#00e599]/10 border border-[#00e599]/30 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      Verified
                    </span>
                  )}
                  {account.displayName && (
                    <span className="text-sm text-[#8a8f98] truncate">
                      ({account.displayName})
                    </span>
                  )}
                </div>

                {account.category && (
                  <p className="text-xs text-[#5c6068] mt-0.5">{account.category}</p>
                )}

                {/* Stats */}
                <div className="flex gap-6 mt-2">
                  <div className="text-center">
                    <div className="text-sm font-bold text-white">{formatNumber(account.followerCount)}</div>
                    <div className="text-xs text-[#5c6068]">Followers</div>
                  </div>
                  <div className="w-px bg-[#2a2d35]"></div>
                  <div className="text-center">
                    <div className="text-sm font-bold text-white">{formatNumber(account.followingCount)}</div>
                    <div className="text-xs text-[#5c6068]">Following</div>
                  </div>
                </div>

                {/* Last Check */}
                {account.lastCheckedAt && (
                  <p className="text-xs text-[#5c6068] mt-1.5">
                    Last checked: {new Date(account.lastCheckedAt).toLocaleString()}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-row sm:flex-col gap-2 sm:gap-2 items-center sm:items-end mt-3 sm:mt-0" onClick={(e) => e.stopPropagation()}>
                {/* Delete Button */}
                <button
                  onClick={() => onDelete(account.id)}
                  className="text-xs text-red-400 hover:text-red-300 px-2.5 py-1 rounded hover:bg-red-500/10 transition-colors flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>

                {/* Automation Toggle */}
                <button
                  onClick={() => onToggleMonitoring(account.id, !account.monitoringEnabled)}
                  className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all flex items-center gap-1 ${account.monitoringEnabled
                    ? 'bg-[#00e599]/15 text-[#00e599] border border-[#00e599]/30 hover:bg-[#00e599]/25 shadow-[0_0_10px_rgba(0,229,153,0.1)]'
                    : 'bg-[#1e2025] text-[#8a8f98] border border-[#2a2d35] hover:bg-[#252830]'
                    }`}
                >
                  {account.monitoringEnabled ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                  {account.monitoringEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Monitoring Settings */}
            {account.monitoringEnabled && (
              <div className="mt-3 pt-3 border-t border-[#22252b]" onClick={(e) => e.stopPropagation()}>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-[#c0c4cc]">
                    <input
                      type="checkbox"
                      checked={account.monitorPosts}
                      onChange={() => onTogglePosts(account.id, !account.monitorPosts)}
                      className="rounded border-[#2a2d35] bg-[#18191c] accent-[#00e599]"
                    />
                    <span>Monitor Posts</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-[#c0c4cc]">
                    <input
                      type="checkbox"
                      checked={account.monitorReels}
                      onChange={() => onToggleReels(account.id, !account.monitorReels)}
                      className="rounded border-[#2a2d35] bg-[#18191c] accent-[#00e599]"
                    />
                    <span>Monitor Reels</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  )
}