'use client'

import { Menu } from 'lucide-react'

interface MobileHeaderProps {
  onMenuClick: () => void
  title?: string
}

export default function MobileHeader({ onMenuClick, title }: MobileHeaderProps) {
  return (
    <div className="fixed top-0 left-0 right-0 lg:left-64 h-14 bg-[#08080a] border-b border-[#16171b] z-30 px-3 flex items-center justify-between">
      <button
        onClick={onMenuClick}
        className="p-1.5 text-[#8a8f98] hover:text-white transition-colors lg:hidden"
        aria-label="Toggle menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {title && (
        <h1 className="absolute left-1/2 -translate-x-1/2 text-sm lg:text-base font-semibold text-white">
          {title}
        </h1>
      )}

    </div>
  )
}