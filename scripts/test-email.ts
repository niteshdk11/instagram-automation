import * as dotenv from 'dotenv'
import * as nodemailer from 'nodemailer'

// Load environment variables
dotenv.config()

async function testEmail() {
  console.log('Testing Gmail email service...')
  console.log('GMAIL_USER:', process.env.GMAIL_USER)
  console.log('NOTIFICATION_EMAIL:', process.env.NOTIFICATION_EMAIL)

  // Create a simple Gmail transporter for testing
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  })

  try {
    console.log('Sending test email to niteshdk11@gmail.com...')
    await transporter.sendMail({
      from: process.env.GMAIL_USER || 'noreply@initialtrust.com',
      to: 'niteshdk11@gmail.com',
      subject: 'InitialTrust - Test Email',
      text: `
This is a test email from InitialTrust email service.

If you received this email, the Gmail SMTP configuration is working correctly!

Test Details:
- From: ${process.env.GMAIL_USER}
- To: niteshdk11@gmail.com
- Time: ${new Date().toLocaleString()}

You can now safely use the automation features of InitialTrust.

---
This is an automated test from InitialTrust.
      `.trim()
    })
    console.log('✅ Test email sent successfully to niteshdk11@gmail.com!')
  } catch (error) {
    console.error('❌ Failed to send test email:', error)
    process.exit(1)
  }
}

testEmail()