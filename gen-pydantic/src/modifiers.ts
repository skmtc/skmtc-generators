import type { Modifiers, Stringable } from '@skmtc/core'

/**
 * The one place that writes `| None`. A value that can be `null` on the
 * wire, or that can be absent, has the type `T | None`. The field that
 * holds an optional value adds the default (`= None`): see
 * `PydanticField`.
 */
export const applyModifiers = (
  value: Stringable,
  { required, nullable }: Modifiers,
): string => (required && !nullable ? `${value}` : `${value} | None`)
