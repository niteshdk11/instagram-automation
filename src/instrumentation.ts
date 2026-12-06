export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.INSTAGRAM_MONITORING === '1') {
    const { startMonitoring } = await import('./lib/instagram-monitor/monitor')
    startMonitoring()
  }
}
