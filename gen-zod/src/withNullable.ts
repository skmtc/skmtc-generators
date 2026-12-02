import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'

export const withNullable = (
  value: Stringable,
  { nullable }: Modifiers,
): string => {
  return nullable ? `${value}.nullable()` : `${value}`;
};
