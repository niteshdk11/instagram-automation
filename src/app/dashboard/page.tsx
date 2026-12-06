'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import DashboardLayout from '@/components/DashboardLayout'

interface Account {
  id: string
  username: string
  displayName: string | null
  profileUrl: string
  monitoringEnabled: boolean
  lastCheckedAt: string | null
  lastError: string | null
}

interface ProfilePreview {
  profileImageUrl: string | null
  postCount: number | null
  followerCount: number | null
  followingCount: number | null
  bio: string | null
  username: string
  displayName: string | null
  profileUrl: string
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options)
  if (response.redirected) throw new Error('Sign in again to continue.')
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'The request failed.')
  return data
}

function withJson(method: string, body: object): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

export default function Dashboard() {
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [username, setUsername] = useState('')
  const [preview, setPreview] = useState<ProfilePreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    const { accounts } = await requestJson<{ accounts: Account[] }>('/api/accounts', { cache: 'no-store' })
    setAccounts(accounts)
  }, [])

  useEffect(() => {
    const load = () => void refresh().catch(error => setError(error.message))
    load()
    const timer = window.setInterval(load, 30_000)
    return () => window.clearInterval(timer)
  }, [refresh])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The request failed.')
    } finally {
      setBusy(false)
    }
  }

  function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPreview(null)
    void run(async () => {
      const { profile } = await requestJson<{ profile: ProfilePreview }>('/api/instagram/fetch-profile', withJson('POST', { username }))
      setPreview(profile)
    })
  }

  return (
    <DashboardLayout title="Instagram monitoring">
      <div className="mx-auto max-w-3xl space-y-8">
        <header>
          <h1 className="text-3xl font-semibold text-white">Instagram monitoring</h1>
          <p className="mt-2 text-sm text-[#a2a7b0]">Active profiles are checked every five minutes. New posts and reels trigger a Gmail alert.</p>
        </header>

        <section className="rounded-xl border border-[#26282e] bg-[#0e0f12] p-5">
          <form onSubmit={lookup} className="space-y-2">
            <label htmlFor="username" className="text-sm font-medium">Instagram username</label>
            <div className="flex flex-wrap gap-2">
              <input id="username" value={username} onChange={event => {
                setUsername(event.target.value)
                setPreview(null)
              }} placeholder="@username" maxLength={31} required disabled={busy}
                className="min-w-40 flex-1 rounded-lg border border-[#363940] bg-[#08080a] px-3 py-2" />
              <button disabled={busy} className="rounded-lg bg-[#00e599] px-4 py-2 text-sm font-semibold text-[#08080a] disabled:opacity-50">
                Fetch profile
              </button>
            </div>
          </form>

          {preview && (
            <article aria-label="Instagram profile preview" className="mt-5 overflow-hidden rounded-xl border border-[#30333b] bg-[#090a0d]">
              <div className="p-4 sm:p-6">
                <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 sm:gap-x-7">
                  <div className="grid size-16 place-items-center overflow-hidden rounded-full border border-[#363940] bg-[#181b21] text-xl font-semibold sm:row-span-2 sm:size-24 sm:text-3xl">
                    {preview.profileImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview.profileImageUrl} alt={preview.username + ' profile photo'}
                        width={96} height={96} referrerPolicy="no-referrer" className="size-full object-cover" />
                    ) : <span aria-hidden="true">{preview.username.charAt(0).toUpperCase()}</span>}
                  </div>
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-semibold text-white sm:text-2xl">{preview.displayName || preview.username}</h2>
                    <a className="break-all text-sm text-[#a2a7b0] hover:text-white hover:underline"
                      href={preview.profileUrl} target="_blank" rel="noreferrer">@{preview.username}</a>
                  </div>
                  <dl className="col-span-2 grid grid-cols-3 divide-x divide-[#26282e] text-center sm:col-span-1 sm:text-left">
                    {[
                      { label: 'Posts', count: preview.postCount },
                      { label: 'Followers', count: preview.followerCount },
                      { label: 'Following', count: preview.followingCount }
                    ].map(({ label, count }) => (
                      <div key={label} className="flex flex-col px-2 first:pl-0 sm:px-4">
                        <dt className="order-2 mt-0.5 text-xs text-[#a2a7b0] sm:text-sm">{label}</dt>
                        <dd className="text-base font-semibold tabular-nums text-white sm:text-lg">
                          {typeof count === 'number' ? count.toLocaleString() : <span aria-label="Unavailable">?</span>}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
                {preview.bio && <p className="mt-5 whitespace-pre-line break-words text-sm leading-relaxed text-[#dadddf]">{preview.bio}</p>}
              </div>
              <div className="flex justify-end border-t border-[#26282e] px-4 py-3 sm:px-6">
              <button disabled={busy} className="rounded-lg bg-[#00e599] px-4 py-2 text-sm font-semibold text-[#08080a] disabled:opacity-50"
                onClick={() => void run(async () => {
                  await requestJson('/api/accounts', withJson('POST', { username: preview.username }))
                  setPreview(null)
                  setUsername('')
                  await refresh()
                })}>
                Start monitoring
              </button>
              </div>
            </article>
          )}
        </section>

        <div aria-live="polite">
          {busy && <p className="text-sm text-[#a2a7b0]">Working…</p>}
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        </div>

        <section>
          <h2 className="mb-3 text-lg font-semibold">Monitored profiles</h2>
          {accounts?.length === 0 && <p className="text-sm text-[#a2a7b0]">Add an Instagram profile to get started.</p>}
          {!accounts && !error && <p className="text-sm text-[#a2a7b0]">Loading profiles…</p>}
          <ul className="space-y-3">
            {accounts?.map(account => (
              <li key={account.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#26282e] bg-[#0e0f12] p-4">
                <div>
                  <Link href={'/dashboard/accounts/' + account.id} className="font-semibold hover:underline">
                    @{account.username}
                  </Link>
                  <p className="mt-1 text-sm text-[#a2a7b0]">
                    {account.monitoringEnabled ? 'Active' : 'Paused'}
                    {account.lastCheckedAt && ' · Last checked ' + new Date(account.lastCheckedAt).toLocaleString()}
                  </p>
                  {account.lastError && <p className="mt-1 text-sm text-red-400">{account.lastError}</p>}
                </div>
                <div className="flex flex-wrap gap-3 text-sm">
                  <Link href={'/dashboard/accounts/' + account.id} className="rounded-md border border-[#363940] px-3 py-1.5 hover:bg-white/5">View log</Link>
                  <button className="rounded-md border border-[#363940] px-3 py-1.5 disabled:opacity-50" disabled={busy}
                    onClick={() => void run(async () => {
                      await requestJson('/api/accounts/' + account.id, withJson('PATCH', { monitoringEnabled: !account.monitoringEnabled }))
                      await refresh()
                    })}>
                    {account.monitoringEnabled ? 'Pause' : 'Resume'}
                  </button>
                  <button className="px-2 text-[#a2a7b0] hover:text-red-400 disabled:opacity-50" disabled={busy}
                    onClick={() => {
                      if (!window.confirm('Remove @' + account.username + ' from monitoring?')) return
                      void run(async () => {
                        await requestJson('/api/accounts/' + account.id, { method: 'DELETE' })
                        await refresh()
                      })
                    }}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DashboardLayout>
  )
}
