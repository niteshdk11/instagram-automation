'use client'

import { useMemo, useState } from 'react'
import {
    Circle,
    BookOpen,
    Eye,
    Heart,
    ListOrdered,
    MessageCircle,
    Repeat2,
    Share2,
    Users,
    X,
    type LucideIcon,
} from 'lucide-react'
import magicConfig from '@/lib/magic-config.json'

export type MagicScope = 'post' | 'accountWeekly'
export type MagicMetrics = Record<string, number>

export interface MagicMetricDefinition {
    key: string
    label: string
    icon: string
    max: number
    step: number
    defaultValue: number
    pricePerThousand: number
    visible: boolean
    enabled: boolean
    defaultSelected: boolean
}

interface MagicMetricConfigProps {
    scope: MagicScope
    onSubmit: (metrics: MagicMetrics, price: number) => Promise<void>
    onClose: () => void
    automationEnabled?: boolean
    postIdentifier?: string
    accountIdentifier: string
    onAutomationChange?: (enabled: boolean) => void
    placement?: 'bottom-left' | 'top-right'
}

const iconMap: Record<string, LucideIcon> = {
    book: BookOpen,
    eye: Eye,
    heart: Heart,
    list: ListOrdered,
    message: MessageCircle,
    repeat: Repeat2,
    share: Share2,
    users: Users,
}

export function getMagicMetrics(scope: MagicScope) {
    const metrics = magicConfig[scope].metrics as MagicMetricDefinition[]
    return metrics.filter((metric) => metric.visible && metric.enabled)
}

function calculatePrice(metrics: MagicMetricDefinition[], values: MagicMetrics) {
    return metrics.reduce((total, metric) => {
        const value = values[metric.key] ?? 0
        return total + Math.ceil((value / 1000) * metric.pricePerThousand)
    }, 0)
}

export default function MagicMetricConfig({
    scope,
    onSubmit,
    onClose,
    automationEnabled = true,
    postIdentifier,
    accountIdentifier,
    onAutomationChange,
    placement = 'bottom-left',
}: MagicMetricConfigProps) {
    const availableMetrics = useMemo(() => getMagicMetrics(scope), [scope])
    const defaultKeys = useMemo(
        () => availableMetrics.filter((metric) => metric.defaultSelected).map((metric) => metric.key),
        [availableMetrics]
    )
    const [selectedKeys, setSelectedKeys] = useState(defaultKeys)
    const [values, setValues] = useState<MagicMetrics>(() =>
        Object.fromEntries(availableMetrics.map((metric) => [metric.key, metric.defaultValue]))
    )
    const [saving, setSaving] = useState(false)

    const selectedMetrics = availableMetrics.filter((metric) => selectedKeys.includes(metric.key))
    const addableMetrics = availableMetrics.filter((metric) => !selectedKeys.includes(metric.key))
    const price = calculatePrice(selectedMetrics, values)

    const updateValue = (metric: MagicMetricDefinition, rawValue: string) => {
        const parsed = Number(rawValue)
        const value = Math.min(metric.max, Math.max(0, Number.isFinite(parsed) ? parsed : 0))
        setValues((current) => ({ ...current, [metric.key]: value }))
    }

    const handleSubmit = async () => {
        setSaving(true)
        try {
            await onSubmit(
                Object.fromEntries(selectedMetrics.map((metric) => [metric.key, values[metric.key] ?? 0])),
                price
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className={`absolute z-[100] w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-[#2a2d35] bg-[#0e0f12] p-3 shadow-2xl shadow-black/50 ${placement === 'top-right' ? 'right-0 top-full mt-2' : 'bottom-12 left-0'}`}>
            <div className="mb-3 flex items-center justify-between border-b border-[#22252b] pb-2">
                <div>
                    <p className="text-sm font-semibold text-white">
                        {scope === 'post' ? 'Magic Config' : 'Weekly Magic'}
                    </p>
                    <p className="text-[11px] text-[#8a8f98]">Set targets and review the price</p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-md p-1 text-[#8a8f98] hover:bg-[#18191c] hover:text-white"
                    aria-label="Close Magic Config"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {scope === 'accountWeekly' && onAutomationChange && (
                <label className="mb-3 flex items-center gap-2 rounded-md border border-[#2a2d35] bg-[#18191c] px-2.5 py-2 text-xs text-[#c0c4cc]">
                    <input
                        type="checkbox"
                        checked={automationEnabled}
                        onChange={(event) => onAutomationChange(event.target.checked)}
                        className="accent-[#00e599]"
                    />
                    Enable Automation
                </label>
            )}

            <div className="space-y-2">
                {selectedMetrics.map((metric) => {
                    const Icon = iconMap[metric.icon] ?? Circle
                    const value = values[metric.key] ?? metric.defaultValue
                    return (
                        <div key={metric.key} className="grid grid-cols-[1.1rem_minmax(0,1fr)_4.5rem_1.25rem] items-center gap-2">
                            <span title={metric.label} className="text-[#00e599]">
                                <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <input
                                type="range"
                                min="0"
                                max={metric.max}
                                step={metric.step}
                                value={value}
                                onChange={(event) => updateValue(metric, event.target.value)}
                                aria-label={`${metric.label} target`}
                                className="min-w-0 accent-[#00e599]"
                            />
                            <input
                                type="number"
                                min="0"
                                max={metric.max}
                                step={metric.step}
                                value={value}
                                onChange={(event) => updateValue(metric, event.target.value)}
                                aria-label={`${metric.label} value`}
                                className="w-full rounded-md border border-[#2a2d35] bg-[#18191c] px-2 py-1 text-right text-xs text-white outline-none focus:border-[#00e599]"
                            />
                            <button
                                type="button"
                                onClick={() => setSelectedKeys((current) => current.filter((key) => key !== metric.key))}
                                className="rounded-full p-0.5 text-[#5c6068] hover:bg-[#18191c] hover:text-white"
                                aria-label={`Remove ${metric.label}`}
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    )
                })}
            </div>

            {addableMetrics.length > 0 && (
                <label className="mt-3 block text-xs text-[#8a8f98]">
                    Add metric
                    <select
                        value=""
                        onChange={(event) => {
                            const key = event.target.value
                            if (!key) return
                            setSelectedKeys((current) => [...current, key])
                        }}
                        className="mt-1 w-full rounded-md border border-[#2a2d35] bg-[#18191c] px-2 py-2 text-xs text-white outline-none focus:border-[#00e599]"
                    >
                        <option value="">Choose an available metric</option>
                        {addableMetrics.map((metric) => (
                            <option key={metric.key} value={metric.key}>{metric.label}</option>
                        ))}
                    </select>
                </label>
            )}

            {scope === 'accountWeekly' && (
                <p className={`mt-3 rounded-md border px-2.5 py-2 text-xs ${automationEnabled ? 'border-[#00e599]/30 bg-[#00e599]/10 text-[#9df5d5]' : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
                    {automationEnabled ? 'Automation is enabled for this account.' : 'Enable account automation before ordering weekly Magic.'}
                </p>
            )}

            <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || (scope === 'accountWeekly' && !automationEnabled)}
                className="mt-3 w-full rounded-lg bg-[#00e599] px-3 py-2 text-sm font-semibold text-black transition hover:bg-[#00c784] disabled:cursor-not-allowed disabled:opacity-50"
            >
                {saving ? 'Sending...' : `${scope === 'post' ? 'Order' : 'Weekly Order'} (₹${price})`}
            </button>
            <span className="sr-only">{postIdentifier ?? accountIdentifier}</span>
        </div>
    )
}
