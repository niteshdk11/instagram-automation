'use client'

import { useState, useEffect } from 'react'
import DashboardLayout from '@/components/DashboardLayout'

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

export default function ActivityPage() {
  const [events, setEvents] = useState<MonitoringEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    loadEvents()
  }, [])

  const loadEvents = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/monitoring/events')
      const data = await response.json()
      if (response.ok) {
        setEvents(data.events)
      }
    } catch (error) {
      console.error('Failed to load events:', error)
    } finally {
      setLoading(false)
    }
  }

  // Auto-refresh events every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadEvents()
    }, 10000)

    return () => clearInterval(interval)
  }, [])

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'sent':
        return 'text-[#00e599] bg-[#00e599]/15 border border-[#00e599]/30'
      case 'failed':
        return 'text-red-400 bg-red-500/15 border border-red-500/30'
      default:
        return 'text-amber-300 bg-amber-500/15 border border-amber-500/30'
    }
  }

  const getEventTypeLabel = (eventType: string) => {
    return eventType.replace('_', ' ').toLowerCase()
  }

  return (
    <DashboardLayout title="Activity Log">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">Activity Log</h1>
          <p className="text-sm text-[#8a8f98] mt-1">Monitoring events and notifications</p>
        </div>

        <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-4 lg:p-6 shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#00e599]"></div>
              <span className="ml-3 text-[#8a8f98]">Loading activity...</span>
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-12 text-[#8a8f98]">
              <div className="text-3xl mb-2">📊</div>
              <p className="font-medium text-white">No activity yet</p>
              <p className="text-xs text-[#5c6068] mt-1">Add accounts and enable monitoring to see automatic alerts</p>
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="bg-[#121316] border border-[#1e2026] border-l-4 border-l-[#00e599] rounded-lg p-4 hover:border-[#2b2e36] transition-all"
                >
                  <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="font-semibold text-white">
                          @{event.profile.username}
                        </span>
                        {event.profile.displayName && (
                          <span className="text-xs text-[#8a8f98]">
                            ({event.profile.displayName})
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#c0c4cc] capitalize mb-2">
                        {getEventTypeLabel(event.eventType)}
                      </p>

                      {event.media && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-2">
                          {event.media.thumbnailUrl && (
                            <img
                              src={event.media.thumbnailUrl}
                              alt={event.media.mediaType}
                              className="w-12 h-12 rounded object-cover border border-[#2a2d35]"
                            />
                          )}
                          <a
                            href={event.media.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#00e599] hover:underline"
                          >
                            View on Instagram →
                          </a>
                        </div>
                      )}

                      <p className="text-xs text-[#5c6068]">
                        Detected: {new Date(event.detectedAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="ml-0 sm:ml-4 text-right">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-xs font-medium uppercase tracking-wider ${getStatusBadge(event.notificationStatus)}`}
                      >
                        {event.notificationStatus}
                      </span>
                      {event.notificationSentAt && (
                        <p className="text-xs text-[#5c6068] mt-1.5">
                          Sent: {new Date(event.notificationSentAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}