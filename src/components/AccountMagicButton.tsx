'use client'

import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import MagicMetricConfig, { type MagicMetrics } from './MagicMetricConfig'

interface AccountMagicButtonProps {
    accountId: string
    automationActive: boolean
}

export default function AccountMagicButton({ accountId, automationActive }: AccountMagicButtonProps) {
    const [isOpen, setIsOpen] = useState(false)
    const [automationEnabled, setAutomationEnabled] = useState(automationActive)

    const submitOrder = async (metrics: MagicMetrics, price: number) => {
        try {
            const response = await fetch('/api/magic-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'accountWeekly',
                    instagramAccountId: accountId,
                    frequency: 'weekly',
                    automationEnabled,
                    metrics,
                    price,
                }),
            })

            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Could not send weekly Magic order')

            toast.success('Weekly account Magic order sent')
            setIsOpen(false)
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Could not send weekly Magic order')
        }
    }

    return (
        <div className="relative" onClick={(event) => event.stopPropagation()}>
            <button
                type="button"
                onClick={() => setIsOpen((current) => !current)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#00e599]/40 bg-[#0e0f12] px-2.5 py-1.5 text-xs font-semibold text-[#9df5d5] transition hover:border-[#00e599] hover:bg-[#131418]"
                aria-expanded={isOpen}
            >
                <Sparkles className="h-3.5 w-3.5" />
                Weekly Magic
            </button>
            {isOpen && (
                <MagicMetricConfig
                    scope="accountWeekly"
                    accountIdentifier={accountId}
                    automationEnabled={automationEnabled}
                    onAutomationChange={setAutomationEnabled}
                    placement="top-right"
                    onClose={() => setIsOpen(false)}
                    onSubmit={submitOrder}
                />
            )}
        </div>
    )
}
