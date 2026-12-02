import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'
import { CsNullable } from '@skmtc/lang-csharp/CsNullable'

type CsStjOptionalArgs = {
  type: Stringable
  modifiers: Modifiers
}

/**
 * A type where it is written, with `?` where the value can be absent or
 * `null`: `string?`, `long?`, `Address?`. It is the one place that decides
 * the mark.
 *
 * C# has one absent value, `null`, for a property that the JSON leaves
 * out and for one that it sets to `null`. `CsStjProperty` says which of
 * the two the property writes.
 */
export class CsStjOptional {
  type: CsNullable

  constructor({ type, modifiers }: CsStjOptionalArgs) {
    this.type = new CsNullable({
      type,
      nullable: !modifiers.required || modifiers.nullable === true,
    })
  }

  toString(): string {
    return `${this.type}`
  }
}
