'use client'

import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState, useEffect } from 'react'
import { Home, Users, BarChart3, User, LogOut } from 'lucide-react'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/login')
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  const handleNavClick = () => {
    // Close sidebar on mobile after navigation
    if (window.innerWidth < 768) {
      onClose()
    }
  }

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Home },
    { path: '/dashboard/accounts', label: 'Accounts', icon: Users },
    { path: '/dashboard/activity', label: 'Activity', icon: BarChart3 },
    { path: '/profile', label: 'Profile', icon: User },
  ]

  if (!mounted) {
    return null
  }

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed left-0 top-0 h-screen bg-[#08080a] border-r border-[#16171b] flex flex-col z-50 transition-transform duration-300 ease-in-out
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:fixed lg:w-64 w-64
        overflow-y-auto
      `}>
        {/* Logo */}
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
                    onClick={handleNavClick}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-all ${isActive
                      ? 'bg-[#131418] text-[#00e599] font-medium border-l-2 border-[#00e599]'
                      : 'text-[#8a8f98] hover:text-[#f4f4f6] hover:bg-[#0e0f12]'
                      }`}
                  >
                    <item.icon className="w-5 h-5" />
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
            <LogOut className="w-5 h-5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </>
  )
}