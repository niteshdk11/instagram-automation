'use client'

import { useState, useEffect } from 'react'
import { toast } from 'react-hot-toast'
import Sidebar from '@/components/Sidebar'
import AddAccountModal from '@/components/AddAccountModal'
import AccountsList from '@/components/AccountsList'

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
  lastError?: string
  verified?: boolean
  category?: string
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [addingAccount, setAddingAccount] = useState(false)
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    loadAccounts()
  }, [])

  const loadAccounts = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/accounts')
      const data = await response.json()
      if (response.ok) {
        setAccounts(data.accounts)
      }
    } catch (error) {
      console.error('Failed to load accounts:', error)
    } finally {
      setLoading(false)
    }
  }

  // Auto-refresh accounts every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadAccounts()
    }, 30000)

    return () => clearInterval(interval)
  }, [])

  const handleAddAccount = async (username: string, profileData?: any) => {
    setAddingAccount(true)
    try {
      // Use profile data from modal if available, otherwise fetch
      let profileUrl: string
      let displayName: string | undefined
      let profileImageUrl: string | undefined
      let followerCount: number | undefined
      let followingCount: number | undefined
      let bio: string | undefined
      let verified: boolean | undefined
      let category: string | undefined

      if (profileData) {
        // Use data from modal preview
        profileUrl = `https://www.instagram.com/${username}/`
        displayName = profileData.displayName
        profileImageUrl = profileData.profileImageUrl
        followerCount = profileData.followerCount
        followingCount = profileData.followingCount
        bio = profileData.bio
        verified = profileData.verified
        category = profileData.category
      } else {
        // Fetch the profile
        const fetchResponse = await fetch('/api/instagram/fetch-profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username })
        })

        const fetchData = await fetchResponse.json()

        if (!fetchResponse.ok) {
          throw new Error(fetchData.error || 'Failed to fetch profile')
        }

        profileUrl = fetchData.profile.profileUrl
        displayName = fetchData.profile.displayName
        profileImageUrl = fetchData.profile.profileImageUrl
        followerCount = fetchData.profile.followerCount
        followingCount = fetchData.profile.followingCount
        bio = fetchData.profile.bio
        verified = fetchData.profile.verified
        category = fetchData.profile.category
      }

      // Save the account with full profile data
      const saveResponse = await fetch('/api/instagram/save-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          profileUrl,
          displayName,
          profileImageUrl,
          followerCount,
          followingCount,
          bio,
          verified,
          category
        })
      })

      const saveData = await saveResponse.json()

      if (!saveResponse.ok) {
        if (saveData.code === 'DUPLICATE_ACCOUNT') {
          toast.error('This account is already added to your list')
        } else {
          throw new Error(saveData.error || 'Failed to save profile')
        }
        return
      }

      setShowAddModal(false)
      loadAccounts()
      toast.success('Account saved successfully!')
    } catch (error) {
      console.error('Error adding account:', error)
      toast.error('Failed to add account')
    } finally {
      setAddingAccount(false)
    }
  }

  const handleDeleteAccount = async (accountId: string) => {
    if (!confirm('Are you sure you want to delete this account?')) return

    try {
      const response = await fetch(`/api/accounts/${accountId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Failed to delete account')
      }

      loadAccounts()
      toast.success('Account deleted successfully!')
    } catch (error) {
      console.error('Error deleting account:', error)
      toast.error('Failed to delete account')
    }
  }

  const handleToggleMonitoring = async (accountId: string, enabled: boolean) => {
    try {
      const response = await fetch('/api/instagram/update-monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: accountId,
          monitoringEnabled: enabled
        })
      })

      if (!response.ok) {
        throw new Error('Failed to update monitoring')
      }

      loadAccounts()
      toast.success(`Monitoring ${enabled ? 'enabled' : 'disabled'}!`)
    } catch (error) {
      console.error('Error updating monitoring:', error)
      toast.error('Failed to update monitoring')
    }
  }

  const handleTogglePosts = async (accountId: string, enabled: boolean) => {
    try {
      const response = await fetch('/api/instagram/update-monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: accountId,
          monitorPosts: enabled
        })
      })

      if (!response.ok) {
        throw new Error('Failed to update monitoring')
      }

      loadAccounts()
      toast.success(`Posts monitoring ${enabled ? 'enabled' : 'disabled'}!`)
    } catch (error) {
      console.error('Error updating monitoring:', error)
      toast.error('Failed to update monitoring')
    }
  }

  const handleToggleReels = async (accountId: string, enabled: boolean) => {
    try {
      const response = await fetch('/api/instagram/update-monitoring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: accountId,
          monitorReels: enabled
        })
      })

      if (!response.ok) {
        throw new Error('Failed to update monitoring')
      }

      loadAccounts()
      toast.success(`Reels monitoring ${enabled ? 'enabled' : 'disabled'}!`)
    } catch (error) {
      console.error('Error updating monitoring:', error)
      toast.error('Failed to update monitoring')
    }
  }

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
      <Sidebar />

      <div className="ml-64 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">Monitored Accounts</h1>
              <p className="text-sm text-[#8a8f98] mt-1">Manage your monitored Instagram accounts</p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 bg-[#00e599] text-black font-semibold text-sm rounded-lg hover:bg-[#00c784] shadow-[0_0_15px_rgba(0,229,153,0.15)] transition-all"
            >
              + Add Account
            </button>
          </div>

          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00e599]"></div>
                <span className="ml-3 text-[#8a8f98]">Loading accounts...</span>
              </div>
            ) : (
              <AccountsList
                accounts={accounts}
                onDelete={handleDeleteAccount}
                onToggleMonitoring={handleToggleMonitoring}
                onTogglePosts={handleTogglePosts}
                onToggleReels={handleToggleReels}
              />
            )}
          </div>
        </div>
      </div>

      <AddAccountModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onAdd={handleAddAccount}
        loading={addingAccount}
        existingAccounts={accounts.map(acc => acc.username)}
      />
    </div>
  )
}