# InitialTrust - Phase 1

A simple social-proof automation platform for monitoring Instagram profiles and detecting new content.

## 🚀 Phase 1 Overview

This is Phase 1 of InitialTrust, focused on proving the core workflow:

1. User enters a public Instagram username/profile URL
2. System fetches public profile information
3. System displays recent public Posts/Reels
4. User can enable Auto Campaign monitoring
5. Background worker periodically checks the public profile
6. System detects new Post/Reel
7. System creates a detection event
8. System sends Gmail notification

## 🛠 Tech Stack

- **Frontend**: Next.js 16, TypeScript, App Router, Tailwind CSS
- **Database**: PostgreSQL (Neon), Prisma ORM
- **Backend**: Next.js server-side APIs/server actions, TypeScript
- **Background Processing**: Simple scheduled worker/cron approach
- **Instagram Data**: Lightweight HTTP requests, HTML/JSON parsing
- **Email**: Gmail SMTP (nodemailer)

## 📋 Prerequisites

- Node.js 18+ 
- npm or yarn
- Neon PostgreSQL account (or any PostgreSQL database)
- Gmail account with app password

## 🚀 Getting Started

### 1. Clone and Install

```bash
cd initial-trust
npm install
```

### 2. Environment Setup

Create a `.env` file in the root directory:

```env
# Database - Get your connection string from https://console.neon.tech/
DATABASE_URL="postgresql://user:password@ep-xyz.region.aws.neon.tech/initialtrust?sslmode=require&schema=public"

# Email - Replace with your Gmail credentials
# Get app password: https://support.google.com/accounts/answer/185833
GMAIL_USER="your-email@gmail.com"
GMAIL_APP_PASSWORD="your-app-password"
NOTIFICATION_EMAIL="recipient@example.com"

# Polling
POLL_INTERVAL_MINUTES=2

# JWT Secret - Change this to a secure random string in production
JWT_SECRET="your-secret-key-change-in-production"
```

### 3. Database Setup

```bash
# Run Prisma migrations
npx prisma@5.22.0 migrate dev --name init

# Generate Prisma Client
npx prisma@5.22.0 generate
```

### 4. Run Development Server

```bash
# Start the Next.js development server
npm run dev

# In a separate terminal, start the monitoring worker
npm run monitor
```

The application will be available at `http://localhost:3000`

## 📁 Project Structure

```
initial-trust/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API routes
│   │   │   ├── auth/          # Authentication endpoints
│   │   │   ├── instagram/     # Instagram data endpoints
│   │   │   └── monitoring/    # Monitoring events endpoints
│   │   ├── dashboard/         # Dashboard page
│   │   ├── login/             # Login page
│   │   └── page.tsx           # Home page
│   ├── components/            # React components
│   ├── lib/                   # Utilities and services
│   │   ├── auth/              # Authentication utilities
│   │   ├── db/                # Database client
│   │   ├── email/             # Email service
│   │   ├── errors.ts          # Error handling
│   │   ├── instagram/         # Instagram fetcher/parser
│   │   └── monitoring/        # Monitoring service
│   └── middleware.ts          # Next.js middleware
├── prisma/
│   ├── schema.prisma          # Database schema
│   └── migrations/            # Database migrations
├── scripts/
│   └── monitor.ts             # Monitoring worker script
└── .env                       # Environment variables
```

## 🗄 Database Schema

### User
- `id` - Unique identifier
- `email` - User email (unique)
- `createdAt` - Account creation timestamp
- `updatedAt` - Last update timestamp

### InstagramProfile
- `id` - Unique identifier
- `userId` - Foreign key to User
- `username` - Instagram username
- `profileUrl` - Profile URL
- `displayName` - Display name
- `profileImageUrl` - Profile picture URL
- `followerCount` - Follower count
- `followingCount` - Following count
- `bio` - Profile bio
- `monitoringEnabled` - Whether monitoring is active
- `monitorPosts` - Whether to monitor posts
- `monitorReels` - Whether to monitor reels
- `lastCheckedAt` - Last check timestamp
- `lastSuccessfulCheckAt` - Last successful check timestamp
- `lastError` - Last error message
- `createdAt` - Creation timestamp
- `updatedAt` - Last update timestamp

### InstagramMedia
- `id` - Unique identifier
- `profileId` - Foreign key to InstagramProfile
- `externalMediaId` - Instagram media ID (unique constraint with profileId)
- `permalink` - Media permalink URL
- `mediaType` - Media type (POST/REEL)
- `thumbnailUrl` - Thumbnail URL
- `publishedAt` - Publication timestamp
- `firstSeenAt` - First detection timestamp
- `createdAt` - Creation timestamp
- `updatedAt` - Last update timestamp

### MonitoringEvent
- `id` - Unique identifier
- `profileId` - Foreign key to InstagramProfile
- `mediaId` - Foreign key to InstagramMedia
- `eventType` - Event type
- `detectedAt` - Detection timestamp
- `notificationStatus` - Notification status (pending/sent/failed)
- `notificationSentAt` - Notification sent timestamp
- `createdAt` - Creation timestamp

## 🔑 Key Features

### Authentication
- Simple email-based authentication
- JWT token management
- Protected routes via middleware

### Instagram Integration
- Public profile fetching without authentication
- Support for username and URL formats
- HTML/JSON parsing with fallbacks
- Error handling for rate limits and private profiles

### Monitoring System
- Configurable polling interval
- Selective monitoring (posts/reels)
- New media detection
- Idempotent event creation
- Error recovery and logging

### Email Notifications
- Gmail SMTP integration
- New media detection alerts
- Notification status tracking

## 🧪 Testing

```bash
# Run tests (when implemented)
npm test
```

## 📝 API Endpoints

### Authentication
- `POST /api/auth/login` - Login with email
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Instagram
- `POST /api/instagram/fetch-profile` - Fetch Instagram profile
- `POST /api/instagram/update-monitoring` - Update monitoring settings

### Monitoring
- `GET /api/monitoring/events` - Get monitoring events

## 🔧 Configuration

### Polling Interval
Set the polling interval in minutes via environment variable:
```env
POLL_INTERVAL_MINUTES=2
```

Allowed values: 2, 5, 10 (or any positive integer)

### Gmail Setup
1. Enable 2-factor authentication on your Gmail account
2. Generate an app password: https://support.google.com/accounts/answer/185833
3. Use the app password in `GMAIL_APP_PASSWORD`

## 🚨 Important Notes

### Security
- Never commit `.env` file to version control
- Change `JWT_SECRET` in production
- Use strong database passwords
- Keep Gmail credentials secure

### Instagram API
- This uses public Instagram data fetching
- No Instagram authentication required
- Respects rate limits and public data availability
- May require updates if Instagram changes their HTML structure

### Limitations
- Phase 1 does not include campaign delivery
- No third-party SMM provider integration
- No credit system or payments
- Basic error handling (production should have more robust monitoring)

## 🐛 Troubleshooting

### Database Connection Issues
- Verify `DATABASE_URL` is correct
- Ensure Neon database is active
- Check network connectivity

### Email Sending Issues
- Verify Gmail credentials
- Check app password is correct
- Ensure 2FA is enabled on Gmail account

### Instagram Fetching Issues
- Profile might be private
- Rate limiting by Instagram
- Network connectivity issues
- Instagram HTML structure changes

## 📈 Future Enhancements (Phase 2+)

- Campaign rule engine
- Multi-provider delivery system
- Credit wallet and payment integration
- Advanced analytics and reporting
- Webhook integrations
- Mobile app

## 📄 License

This project is proprietary software.

## 🤝 Support

For support, please contact the development team.