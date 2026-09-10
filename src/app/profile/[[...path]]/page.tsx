'use client'

import dynamic from 'next/dynamic'
import Sidebar from '@/components/Sidebar'

const UpdateNameCard = dynamic(
  () => import('@neondatabase/auth-ui').then((mod) => mod.UpdateNameCard),
  { ssr: false }
)

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-[#08080a] text-[#f4f4f6]">
      <Sidebar />

      <div className="ml-64 p-8">
        <div className="max-w-xl mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white tracking-tight">Account Profile</h1>
            <p className="text-sm text-[#8a8f98] mt-1">Update your display name</p>
          </div>

          <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-6 shadow-sm min-h-[140px]">
            <UpdateNameCard />
          </div>
        </div>
      </div>
    </div>
  )
}
