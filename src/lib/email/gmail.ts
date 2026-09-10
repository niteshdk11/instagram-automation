import { NewMediaDetectedEmailData, EmailService } from './types'
import * as nodemailer from 'nodemailer'

/**
 * Gmail Email Service
 * 
 * Sends email notifications using Gmail SMTP.
 * Uses environment variables for credentials.
 */
export class GmailService implements EmailService {
  private static readonly GMAIL_USER = process.env.GMAIL_USER
  private static readonly GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD
  private static readonly NOTIFICATION_EMAIL = process.env.NOTIFICATION_EMAIL

  private transporter: nodemailer.Transporter | null = null

  constructor() {
    this.initializeTransporter()
  }

  /**
   * Initialize nodemailer transporter
   */
  private initializeTransporter() {
    if (!GmailService.GMAIL_USER || !GmailService.GMAIL_APP_PASSWORD) {
      console.warn('Gmail credentials not configured, email service will be disabled')
      return
    }

    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: GmailService.GMAIL_USER,
        pass: GmailService.GMAIL_APP_PASSWORD
      }
    }) as nodemailer.Transporter
  }

  /**
   * Send email notification for new media detection
   */
  async sendNewMediaDetectedEmail(data: NewMediaDetectedEmailData): Promise<void> {
    if (!this.transporter) {
      console.warn('Email transporter not initialized, skipping email send')
      return
    }

    const recipientEmail = GmailService.NOTIFICATION_EMAIL || GmailService.GMAIL_USER

    if (!recipientEmail) {
      console.warn('No recipient email configured, skipping email send')
      return
    }

    const subject = 'InitialTrust — New Instagram Content Detected'
    const body = this.buildEmailBody(data)

    try {
      await this.sendEmail(recipientEmail, subject, body)
      console.log(`Email sent successfully to ${recipientEmail}`)
    } catch (error) {
      console.error('Failed to send email:', error)
      throw error
    }
  }

  /**
   * Build email body
   */
  private buildEmailBody(data: NewMediaDetectedEmailData): string {
    const displayName = data.displayName || data.username
    const detectedAt = data.detectedAt.toLocaleString()
    const mediaTypeLower = data.mediaType.toLowerCase()

    return `
A new public Instagram ${mediaTypeLower} was detected.

Username: @${data.username}
Display Name: ${displayName}
Content Type: ${data.mediaType}
Detected at: ${detectedAt}

Post URL: ${data.permalink}

---
This is an automated notification from InitialTrust.
`.trim()
  }

  /**
   * Send email using Gmail SMTP
   */
  private async sendEmail(to: string, subject: string, body: string): Promise<void> {
    if (!this.transporter) {
      throw new Error('Email transporter not initialized')
    }

    await this.transporter.sendMail({
      from: GmailService.GMAIL_USER || 'noreply@initialtrust.com',
      to,
      subject,
      text: body
    })
  }
}