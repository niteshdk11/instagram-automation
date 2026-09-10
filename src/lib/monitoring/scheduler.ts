import { MonitoringService } from './service'

/**
 * PollingScheduler - Simple scheduled worker for monitoring Instagram profiles
 * 
 * This is a lightweight scheduler that runs periodically to check active profiles.
 * For MVP, we use a simple interval-based approach rather than complex cron jobs.
 */
export class PollingScheduler {
  private intervalId: NodeJS.Timeout | null = null
  private pollIntervalMinutes: number
  private isRunning: boolean = false

  constructor(pollIntervalMinutes: number = 2) {
    this.pollIntervalMinutes = pollIntervalMinutes
  }

  /**
   * Start the polling scheduler
   */
  start() {
    if (this.isRunning) {
      console.log('Scheduler is already running')
      return
    }

    this.isRunning = true
    console.log(`Starting polling scheduler with ${this.pollIntervalMinutes} minute interval`)

    // Run immediately on start
    this.runMonitoringCycle()

    // Set up recurring interval
    this.intervalId = setInterval(() => {
      this.runMonitoringCycle()
    }, this.pollIntervalMinutes * 60 * 1000)
  }

  /**
   * Stop the polling scheduler
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
    this.isRunning = false
    console.log('Polling scheduler stopped')
  }

  /**
   * Run a single monitoring cycle
   */
  private async runMonitoringCycle() {
    console.log('Starting monitoring cycle...')
    const startTime = Date.now()

    try {
      const results = await MonitoringService.checkAllProfiles()

      const successCount = results.filter(r => r.success).length
      const failureCount = results.filter(r => !r.success).length
      const totalNewMedia = results.reduce((sum, r) => {
        if ('newMediaCount' in r) {
          return sum + (r.newMediaCount || 0)
        }
        return sum
      }, 0)

      console.log(`Monitoring cycle completed in ${Date.now() - startTime}ms`)
      console.log(`Profiles checked: ${results.length}`)
      console.log(`Success: ${successCount}, Failures: ${failureCount}`)
      console.log(`New media detected: ${totalNewMedia}`)

      // Log individual failures
      results.forEach(result => {
        if (!result.success && 'error' in result) {
          console.error(`Failed to check profile ${result.username}: ${result.error}`)
        }
      })
    } catch (error) {
      console.error('Error in monitoring cycle:', error)
    }
  }

  /**
   * Check if scheduler is running
   */
  isActive(): boolean {
    return this.isRunning
  }
}

/**
 * Create and start a scheduler with environment-based configuration
 */
export function startScheduler(): PollingScheduler {
  const pollIntervalMinutes = parseInt(
    process.env.POLL_INTERVAL_MINUTES || '2',
    10
  )

  const scheduler = new PollingScheduler(pollIntervalMinutes)
  scheduler.start()

  return scheduler
}