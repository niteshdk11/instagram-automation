'use client'

import { Sparkles } from 'lucide-react'
import toast from 'react-hot-toast'
import MagicMetricConfig, { type MagicMetrics } from './MagicMetricConfig'

interface PostMagicButtonProps {
    accountId: string
    postId: string
    isOpen: boolean
    onOpen: () => void
    onClose: () => void
}

export default function PostMagicButton({
    accountId,
    postId,
    isOpen,
    onOpen,
    onClose,
}: PostMagicButtonProps) {
    const submitOrder = async (metrics: MagicMetrics, price: number) => {
        try {
            const response = await fetch('/api/magic-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type: 'post',
                    instagramAccountId: accountId,
                    instagramPostId: postId,
                    metrics,
                    price,
                }),
            })

            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Could not send Magic order')

            toast.success('Post Magic order sent')
            onClose()
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Could not send Magic order')
        }
    }

    return (
        <div className="absolute bottom-3 left-3 z-30" onClick={(event) => event.stopPropagation()}>
            <button
                type="button"
                onClick={isOpen ? onClose : onOpen}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#00e599]/40 bg-[#0e0f12]/95 px-2.5 py-1.5 text-xs font-semibold text-[#9df5d5] shadow-lg shadow-black/30 backdrop-blur transition hover:border-[#00e599] hover:bg-[#131418]"
                aria-expanded={isOpen}
            >
                <Sparkles className="h-3.5 w-3.5" />
                Magic
            </button>
            {isOpen && (
                <MagicMetricConfig
                    scope="post"
                    accountIdentifier={accountId}
                    postIdentifier={postId}
                    onClose={onClose}
                    onSubmit={submitOrder}
                />
            )}
        </div>
    )
}
