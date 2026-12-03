import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { ScalaOption } from '@skmtc/lang-scala/ScalaOption'

type ScalaCirceOptionalArgs = {
  type: Stringable
  modifiers: Modifiers
}

/**
 * A type whose value can be absent. It is the one place that decides an
 * `Option`.
 *
 * Where the value can be absent or `null`, the type is an `Option`:
 * `Option[String]`. `None` is the absent value and the `null` value, so a
 * property that is not required and can be `null` is one `Option`, and
 * not two.
 */
export class ScalaCirceOptional {
  option: ScalaOption

  constructor({ type, modifiers }: ScalaCirceOptionalArgs) {
    this.option = new ScalaOption({
      type,
      optional: !modifiers.required || modifiers.nullable === true,
    })
  }

  toString(): string {
    return `${this.option}`
  }
}
