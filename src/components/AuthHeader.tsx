'use client'

import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth/client'

export default function AuthHeader() {
  const router = useRouter()

  const handleLogout = async () => {
    try {
      await authClient.signOut()
      router.push('/auth/sign-in')
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  return (
    <header className="bg-white shadow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex">
            <div className="flex-shrink-0 flex items-center">
              <h1 className="text-xl font-bold text-gray-900">InitialTrust</h1>
            </div>
          </div>
          <div className="flex items-center">
            <button
              onClick={handleLogout}
              className="ml-3 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}