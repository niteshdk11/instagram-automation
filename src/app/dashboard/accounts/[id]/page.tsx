import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import DashboardLayout from '@/components/DashboardLayout'
import { auth } from '@/lib/auth/neon'
import { prisma } from '@/lib/db/prisma'
import { alertRecipient } from '@/lib/email/gmail'

const PAGE_SIZE = 30

const dates = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Kolkata'
})

function time(date: Date) {
  return <time dateTime={date.toISOString()}>{dates.format(date)} IST</time>
}

export default async function ProfileLog({ params, searchParams }: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const { data: session } = await auth.getSession()
  if (!session?.user?.id) redirect('/auth/sign-in')
  const { id } = await params
  const requested = Number((await searchParams).page)
  const page = Number.isSafeInteger(requested) && requested >= 1 && requested <= 100000 ? requested : 1
  const profile = await prisma.instagramProfile.findFirst({
    where: { id, userId: session.user.id },
    select: { username: true, monitoringEnabled: true, lastCheckedAt: true, monitoringEvents: {
      orderBy: [{ detectedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      select: {
        id: true, eventType: true, detectedAt: true, detail: true,
        notificationStatus: true, notificationSentAt: true,
        notificationAttemptedAt: true, notificationRecipient: true,
        media: { select: { mediaType: true, permalink: true } }
      }
    } }
  })
  if (!profile) notFound()
  const events = profile.monitoringEvents
  const path = '/dashboard/accounts/' + id

  return (
    <DashboardLayout title="Monitoring log">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <Link href="/dashboard" className="text-sm text-[#a2a7b0] hover:text-white">← Monitored profiles</Link>
          <h1 className="mt-3 break-all text-3xl font-semibold text-white">@{profile.username}</h1>
          <p className="mt-2 text-sm text-[#a2a7b0]">
            {profile.monitoringEnabled ? 'Active' : 'Paused'}
            {profile.lastCheckedAt && <> · Last checked {time(profile.lastCheckedAt)}</>}
          </p>
          <p className="mt-1 break-all text-sm text-[#a2a7b0]">Alert recipient: {alertRecipient() ?? 'Not configured'}</p>
        </header>

        <section>
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold">Monitoring log</h2>
            <form action={path}><button type="submit" className="text-sm text-[#a2a7b0] hover:text-white">Refresh log</button></form>
          </div>
          {!events.length && <p className="rounded-xl border border-[#26282e] p-4 text-sm text-[#a2a7b0]">No log entries on this page.</p>}
          <ol className="space-y-3">
            {events.slice(0, PAGE_SIZE).map(event => {
              const isDetection = event.eventType === 'NEW_MEDIA_DETECTED'
              const titles: Record<string, string> = {
                CHECK_COMPLETED: 'Profile checked', CHECK_FAILED: 'Profile check failed',
                BASELINE_RECORDED: 'Starting posts recorded',
                NEW_MEDIA_DETECTED: event.media?.mediaType === 'REEL' ? 'New reel detected' : 'New post detected'
              }
              return (
                <li key={event.id} className="rounded-xl border border-[#26282e] bg-[#0e0f12] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className={event.eventType === 'CHECK_FAILED' ? 'font-semibold text-red-400' : 'font-semibold'}>{titles[event.eventType] ?? 'Monitoring event'}</h3>
                    <span className="text-sm text-[#a2a7b0]">{time(event.detectedAt)}</span>
                  </div>
                  {event.detail && <p className="mt-1 break-words text-sm text-[#a2a7b0]">{event.detail}</p>}
                  {isDetection && (
                    <div className="mt-2 space-y-1 text-sm text-[#a2a7b0]">
                      {event.media && <a className="text-[#00e599] hover:underline" href={event.media.permalink} target="_blank" rel="noreferrer">Open on Instagram</a>}
                      <p className="break-all">
                        Gmail: {event.notificationStatus === 'sent' ? 'Sent' : event.notificationAttemptedAt ? 'Retry pending' : 'Pending'}
                        {event.notificationRecipient && <> · {event.notificationRecipient}</>}
                        {event.notificationSentAt && <> · {time(event.notificationSentAt)}</>}
                      </p>
                      {event.notificationAttemptedAt && !event.notificationSentAt && <p>Last attempt {time(event.notificationAttemptedAt)}</p>}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          <nav aria-label="Log pages" className="mt-4 flex gap-5 text-sm">
            {page > 1 && <Link href={path + '?page=' + (page - 1)} className="text-[#00e599]">Newer entries</Link>}
            {events.length > PAGE_SIZE && <Link href={path + '?page=' + (page + 1)} className="text-[#00e599]">Older entries</Link>}
          </nav>
        </section>
      </div>
    </DashboardLayout>
  )
}
