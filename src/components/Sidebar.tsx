'use client'

import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { authClient } from '@/lib/auth/client'

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.href = '/auth/sign-in'
          },
        },
      })
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      window.location.href = '/auth/sign-in'
    }
  }

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: '🏠' },
    { path: '/dashboard/accounts', label: 'Accounts', icon: '👥' },
    { path: '/dashboard/activity', label: 'Activity', icon: '📊' },
    { path: '/profile', label: 'Profile', icon: '👤' },
  ]

  return (
    <div className="w-64 bg-[#08080a] border-r border-[#16171b] h-screen fixed left-0 top-0 flex flex-col z-20">
      {/* Brand / Logo */}
      <div className="p-6 border-b border-[#16171b]">
        <div className="flex items-center gap-2.5">
          <div className="w-2.5 h-2.5 rounded-full bg-[#00e599] shadow-[0_0_12px_#00e599]"></div>
          <h1 className="text-lg font-bold text-white tracking-tight">InitialTrust</h1>
        </div>
        <p className="text-xs text-[#5c6068] mt-1 pl-5">Instagram Monitoring</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.path || (item.path === '/profile' && pathname.startsWith('/profile'))
            return (
              <li key={item.path}>
                <Link
                  href={item.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-all ${isActive
                      ? 'bg-[#131418] text-[#00e599] font-medium border-l-2 border-[#00e599]'
                      : 'text-[#8a8f98] hover:text-[#f4f4f6] hover:bg-[#0e0f12]'
                    }`}
                >
                  <span className="text-base">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* Logout Button */}
      <div className="p-4 border-t border-[#16171b]">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3.5 py-2.5 w-full rounded-lg text-sm text-[#8a8f98] hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <span className="text-base">🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </div>
  )
}