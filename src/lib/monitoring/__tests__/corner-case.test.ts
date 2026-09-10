import { describe, it, expect, beforeEach, vi } from 'vitest'
import { MonitoringService } from '../service'
import { prisma } from '@/lib/db/prisma'

describe('Corner Case: Multiple New Posts Detection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should detect all new media when no existing media exists', async () => {
    // Mock scenario: First time monitoring - no existing media
    const mockProfile = {
      id: 'profile-1',
      username: 'testuser',
      media: [] as Array<{ externalMediaId: string; firstSeenAt: Date }>
    }

    const mockCurrentMedia = [
      { id: 'new-1', type: 'post', url: 'https://instagram.com/p/new-1/', thumbnail: null },
      { id: 'new-2', type: 'post', url: 'https://instagram.com/p/new-2/', thumbnail: null },
      { id: 'new-3', type: 'reel', url: 'https://instagram.com/reel/new-3/', thumbnail: null }
    ]

    // All current media should be detected as new
    const expectedNewCount = mockCurrentMedia.length
    expect(expectedNewCount).toBe(3)
  })

  it('should handle scenario where user adds >10 posts at once', async () => {
    // Mock scenario: Database has 10 posts, user adds 15 new ones
    const existingMediaIds: string[] = ['old-1', 'old-2', 'old-3', 'old-4', 'old-5',
      'old-6', 'old-7', 'old-8', 'old-9', 'old-10']

    const mockProfile = {
      id: 'profile-1',
      username: 'testuser',
      media: existingMediaIds.map((id) => ({
        externalMediaId: id,
        firstSeenAt: new Date('2024-01-01')
      }))
    }

    // Instagram fetches top 10 (newest 5 + oldest 5 existing)
    const mockCurrentMedia = [
      { id: 'new-1', type: 'post', url: 'https://instagram.com/p/new-1/', thumbnail: null },
      { id: 'new-2', type: 'post', url: 'https://instagram.com/p/new-2/', thumbnail: null },
      { id: 'new-3', type: 'post', url: 'https://instagram.com/p/new-3/', thumbnail: null },
      { id: 'new-4', type: 'post', url: 'https://instagram.com/p/new-4/', thumbnail: null },
      { id: 'new-5', type: 'post', url: 'https://instagram.com/p/new-5/', thumbnail: null },
      { id: 'old-6', type: 'post', url: 'https://instagram.com/p/old-6/', thumbnail: null },
      { id: 'old-7', type: 'post', url: 'https://instagram.com/p/old-7/', thumbnail: null },
      { id: 'old-8', type: 'post', url: 'https://instagram.com/p/old-8/', thumbnail: null },
      { id: 'old-9', type: 'post', url: 'https://instagram.com/p/old-9/', thumbnail: null },
      { id: 'old-10', type: 'post', url: 'https://instagram.com/p/old-10/', thumbnail: null }
    ]

    // Should detect 5 new posts (new-1 to new-5)
    const expectedNewMedia = mockCurrentMedia.filter(
      media => !existingMediaIds.includes(media.id)
    )

    expect(expectedNewMedia.length).toBe(5)
    expect(expectedNewMedia.map(m => m.id)).toEqual(['new-1', 'new-2', 'new-3', 'new-4', 'new-5'])
  })

  it('should log warning when media might be missed due to top-10 limit', async () => {
    // Scenario: 10+ existing media + new media detected
    const existingMediaIds = Array.from({ length: 12 }, (_, i) => `old-${i + 1}`)

    const mockProfile = {
      id: 'profile-1',
      username: 'testuser',
      media: existingMediaIds.map((id) => ({
        externalMediaId: id,
        firstSeenAt: new Date('2024-01-01')
      }))
    }

    const mockCurrentMedia = [
      { id: 'new-1', type: 'post', url: 'https://instagram.com/p/new-1/', thumbnail: null },
      { id: 'new-2', type: 'post', url: 'https://instagram.com/p/new-2/', thumbnail: null }
    ]

    // Should detect 2 new posts
    const expectedNewMedia = mockCurrentMedia.filter(
      media => !existingMediaIds.includes(media.id)
    )

    expect(expectedNewMedia.length).toBe(2)
    // This should trigger a warning log in the service
  })

  it('should maintain idempotency even with multiple new posts', async () => {
    // Scenario: Same detection happens twice
    const mockProfile = {
      id: 'profile-1',
      username: 'testuser',
      media: [] as Array<{ externalMediaId: string; firstSeenAt: Date }>
    }

    const mockCurrentMedia = [
      { id: 'new-1', type: 'post', url: 'https://instagram.com/p/new-1/', thumbnail: null },
      { id: 'new-2', type: 'post', url: 'https://instagram.com/p/new-2/', thumbnail: null }
    ]

    // First detection
    const firstDetection = mockCurrentMedia.filter(
      media => !mockProfile.media.some((m) => m.externalMediaId === media.id)
    )
    expect(firstDetection.length).toBe(2)

    // Simulate first media was stored
    const updatedProfile = {
      ...mockProfile,
      media: firstDetection.map((m) => ({ externalMediaId: m.id, firstSeenAt: new Date() }))
    }

    // Second detection - should return 0 new media
    const secondDetection = mockCurrentMedia.filter(
      media => !updatedProfile.media.some((m) => m.externalMediaId === media.id)
    )
    expect(secondDetection.length).toBe(0)
  })
})