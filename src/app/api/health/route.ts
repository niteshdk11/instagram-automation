import { NextResponse } from 'next/server'

/**
 * Health Check Endpoint
 * 
 * Lightweight endpoint for uptime monitoring and health checks.
 * Returns HTTP 200 + simple JSON response without launching Chromium.
 * Suitable for cron services and uptime monitoring (Render, etc.)
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'instagram-initial-trust'
  })
}

// Also support HEAD requests for minimal overhead
export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}
