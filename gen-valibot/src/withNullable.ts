import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'

export const withNullable = (value: Stringable, { nullable }: Modifiers): string => {
  return nullable ? `v.nullable(${value})` : `${value}`
}