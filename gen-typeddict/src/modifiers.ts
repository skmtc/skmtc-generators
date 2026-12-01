import type { Modifiers, Stringable } from '@skmtc/core'

/**
 * The one place that writes `| None`: for a value that can be `null` on
 * the wire. A key that can be absent is another fact, and `TypedDictField`
 * writes it as `NotRequired[…]`.
 */
export const applyModifiers = (
  value: Stringable,
  { nullable }: Modifiers,
): string => (nullable ? `${value} | None` : `${value}`)
