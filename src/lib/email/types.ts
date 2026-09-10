export interface EmailService {
  sendNewMediaDetectedEmail(data: NewMediaDetectedEmailData): Promise<void>
  sendBatchNewMediaDetectedEmail(data: BatchNewMediaDetectedEmailData): Promise<void>
}

export interface NewMediaDetectedEmailData {
  username: string
  displayName?: string
  mediaType: string
  permalink: string
  detectedAt: Date
  recipientEmail: string
}

export interface BatchNewMediaDetectedEmailData {
  username: string
  displayName?: string
  mediaItems: Array<{
    mediaType: string
    permalink: string
  }>
  detectedAt: Date
  recipientEmail: string
}