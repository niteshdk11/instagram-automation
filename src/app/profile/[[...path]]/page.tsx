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
        <p className="text-sm text-[#8a8f98] mb-4">Update your display name</p>

        <UpdateNameCard
          classNames={{
            footer: '!bg-[#0e0f12] !border-[#1e2026]',
            instructions: 'text-[#8a8f98]',
          }}
        />
      </div>
    </DashboardLayout>
  )
}