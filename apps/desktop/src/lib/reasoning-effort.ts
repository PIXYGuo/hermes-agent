import { normalize } from '@/lib/text'

/** Hermes' reasoning levels, in ascending order — mirrors the backend's
 *  VALID_REASONING_EFFORTS (hermes_constants.py). `none` is not a level: it's
 *  thinking disabled, owned by the Thinking toggle rather than the scale. */
export const REASONING_EFFORTS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'] as const

export type ReasoningEffort = (typeof REASONING_EFFORTS)[number]

/** The scale plus the off state — the full set a config value may hold. */
export const REASONING_EFFORT_VALUES = ['none', ...REASONING_EFFORTS] as const

/** Hermes' built-in level when neither the surface nor the profile config
 *  specifies one (mirrors the backend's own fallback). */
export const DEFAULT_REASONING_EFFORT: ReasoningEffort = 'medium'

/** Compact labels for chrome where space is tight (pill, picker rows). Menus
 *  and settings use the translated `shell.modelOptions` strings instead. */
const SHORT_LABELS: Record<string, string> = {
  none: 'Off',
  minimal: 'Min',
  low: 'Low',
  medium: 'Med',
  high: 'High',
  xhigh: 'XHigh',
  max: 'Max',
  ultra: 'Ultra'
}

export function reasoningEffortLabel(effort: string): string {
  const key = normalize(effort)

  return key ? (SHORT_LABELS[key] ?? effort) : ''
}

export const isReasoningEffort = (value: string): value is ReasoningEffort =>
  REASONING_EFFORTS.includes(normalize(value) as ReasoningEffort)

/** Thinking is on unless a level explicitly says otherwise; an empty value
 *  means "inherit", so it resolves through `fallback` first. */
export const isThinkingEnabled = (effort: string, fallback: string = DEFAULT_REASONING_EFFORT): boolean =>
  normalize(effort || fallback) !== 'none'

/** The level a scale control should show. Empty inherits `fallback`; `none`
 *  (thinking off) selects nothing; anything unrecognized clamps to the default. */
export function resolveReasoningEffort(
  effort: string,
  fallback: string = DEFAULT_REASONING_EFFORT,
  allowed?: readonly string[]
): string {
  const value = normalize(effort || fallback)

  if (value === 'none') {
    return ''
  }

  const scale = allowed?.length ? allowed.filter(isReasoningEffort) : REASONING_EFFORTS

  if (scale.includes(value as ReasoningEffort)) {
    return value
  }

  if (!scale.length) {
    return isReasoningEffort(value) ? value : DEFAULT_REASONING_EFFORT
  }

  // Unknown token keeps the old default. Known-but-unsupported levels
  // snap to the nearest catalog-supported step.
  if (!isReasoningEffort(value)) {
    const inherit = normalize(fallback)

    if (scale.includes(inherit as ReasoningEffort)) {
      return inherit
    }

    return scale.includes(DEFAULT_REASONING_EFFORT) ? DEFAULT_REASONING_EFFORT : (scale[Math.floor(scale.length / 2)] ?? DEFAULT_REASONING_EFFORT)
  }

  const order = new Map(REASONING_EFFORTS.map((name, index) => [name, index]))
  const target = order.get(value as ReasoningEffort) ?? 0

  return scale.reduce((best, candidate) => {
    const bestDelta = Math.abs((order.get(best as ReasoningEffort) ?? 99) - target)
    const nextDelta = Math.abs((order.get(candidate as ReasoningEffort) ?? 99) - target)

    return nextDelta < bestDelta ? candidate : best
  })
}
