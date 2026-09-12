'use client'

import dynamic from 'next/dynamic'
import DashboardLayout from '@/components/DashboardLayout'

const UpdateNameCard = dynamic(
  () => import('@neondatabase/auth-ui').then((mod) => mod.UpdateNameCard),
  { ssr: false }
)

export default function ProfilePage() {
  return (
    <DashboardLayout title="Account Profile">
      <div className="max-w-xl mx-auto">
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight">Account Profile</h1>
          <p className="text-sm text-[#8a8f98] mt-1">Update your display name</p>
        </div>

        <div className="bg-[#0e0f12] border border-[#1e2026] rounded-xl p-4 lg:p-6 shadow-sm min-h-[140px]">
          <UpdateNameCard />
        </div>
      </div>
    </DashboardLayout>
  )
}