export interface EmailService {
  sendNewMediaDetectedEmail(data: NewMediaDetectedEmailData): Promise<void>
}

export interface NewMediaDetectedEmailData {
  username: string
  displayName?: string
  mediaType: string
  permalink: string
  detectedAt: Date
  recipientEmail: string
}