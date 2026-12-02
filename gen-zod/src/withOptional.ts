import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'

export const withOptional = (
  value: Stringable,
  { required }: Modifiers,
): string => {
  return required ? `${value}` : `${value}.optional()`;
};
