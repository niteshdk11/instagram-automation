#!/usr/bin/env node

/**
 * Monitoring Worker Script
 * 
 * This script runs the polling scheduler to monitor Instagram profiles.
 * It should be run as a background process or via a process manager.
 */

import { startScheduler } from '../src/lib/monitoring/scheduler'

console.log('Starting InitialTrust monitoring worker...')

// Start the scheduler
const scheduler = startScheduler()

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...')
  scheduler.stop()
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully...')
  scheduler.stop()
  process.exit(0)
})

// Keep the process alive
console.log('Monitoring worker is running. Press Ctrl+C to stop.')