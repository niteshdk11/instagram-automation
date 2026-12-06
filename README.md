# Initial Trust

Initial Trust monitors public Instagram profiles for new posts and reels. It is the foundation for an Instagram monitoring and automation platform that can send events to our other applications.

## Available today

- Preview a profile and start or pause monitoring from the dashboard.
- Check active profiles every five minutes with Playwright and track previously seen posts.
- Send Gmail alerts and view check, detection, and delivery logs for each profile.

## Run locally with Docker

Copy `.env.example` to `.env` and fill in the Neon Postgres, Neon Auth, and Gmail settings. Gmail alerts go to `GMAIL_USER` by default. Set `NOTIFICATION_EMAIL` to send them to a different address.

```sh
docker compose up --build -d
```

Open `http://localhost:8080`. Docker runs Next.js, Chromium, and the scheduler. The database user needs permission to create and update the app's tables on startup.

## Next steps

The goal is to make Initial Trust a shared Instagram monitoring and automation service for our property management application and WhatsApp workflows.

1. **Connect to Meta's official Instagram APIs.** Set up a Meta app and connect an eligible Instagram professional account. Request the permissions needed for media, comments, and messaging, and complete App Review where required. Use supported Graph API endpoints and webhooks to fetch posts and comments and receive new activity for connected accounts.
2. **Automate Instagram comments and messaging.** Build a workflow to fetch comments, route them to the right team, and send public replies or private replies where Meta permits. Add DM handling for eligible conversations and reusable reply templates for common questions, such as property availability or viewing requests. Validate Meta's messaging permissions and reply rules before enabling automated sends. [Meta messaging documentation](https://developers.facebook.com/docs/messenger-platform/send-messages/)
3. **Integrate with our property management application.** Send new-post and inquiry events through a signed webhook. Include the Instagram account, post or conversation ID, event timestamp, and source link where available. The property management app can associate the event with a property or lead, assign a follow-up, and use the event ID to deduplicate retries.
4. **Connect WhatsApp automation.** Pass relevant inquiries to our WhatsApp workflows when a customer has opted in. Use the WhatsApp Business Platform to send follow-ups such as viewing confirmations or reminders, with approved WhatsApp templates where required. Track delivery status alongside the originating inquiry. [Meta WhatsApp template documentation](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/message_templates/)
5. **Deploy the Docker container to Azure.** Publish the image to Azure Container Registry and run it in Azure Container Apps. Configure HTTPS webhook endpoints, runtime secrets for database and API credentials, and health checks and logs. Keep one replica running for the current polling scheduler, and make background jobs safe to run across replicas before scaling out. [Azure Container Apps scaling documentation](https://learn.microsoft.com/en-us/azure/container-apps/scale-app)
