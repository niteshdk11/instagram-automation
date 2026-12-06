import { createTransport } from 'nodemailer'

export function alertRecipient() {
  return process.env.NOTIFICATION_EMAIL?.trim() || process.env.GMAIL_USER?.trim() || null
}

export class GmailService {
  async sendAlert({ username, permalink, type, recipient }: { username: string; permalink: string; type: string; recipient: string | null }) {
    const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env
    if (!GMAIL_USER || !GMAIL_APP_PASSWORD || !recipient) throw new Error('Gmail credentials are missing')

    const transport = createTransport({
      service: 'gmail',
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000
    })
    const result = await transport.sendMail({
      from: GMAIL_USER,
      to: recipient,
      subject: 'New Instagram ' + type + ' from @' + username,
      text: '@' + username + ' published a new ' + type + '.\n\n' + permalink
    })
    if (!result.accepted.length) throw new Error('Gmail did not accept the alert recipient')
  }
}
