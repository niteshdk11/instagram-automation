'use client'

interface MobileHeaderProps {
  onMenuClick: () => void
  title?: string
}

export default function MobileHeader({ onMenuClick, title }: MobileHeaderProps) {
  return (
    <div className="lg:hidden fixed top-0 left-0 right-0 bg-[#08080a] border-b border-[#16171b] z-30 px-4 py-3 flex items-center justify-between">
      <button
        onClick={onMenuClick}
        className="p-2 text-[#8a8f98] hover:text-white transition-colors"
        aria-label="Toggle menu"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      
      {title && (
        <h1 className="text-base font-semibold text-white">{title}</h1>
      )}
      
      <div className="w-8" /> {/* Spacer for centering */}
    </div>
  )
}
