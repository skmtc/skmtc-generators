import type { GenerateContextType } from '@skmtc/core/generate'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'

/** The traits of a struct and of a union. A struct can hold an `f64`, which has no `Eq`. */
export const VALUE_TRAITS = ['Debug', 'Clone', 'PartialEq']

/** The traits of an enum of strings: a value with no data, which can be a key of a map. */
export const ENUM_TRAITS = ['Debug', 'Clone', 'Copy', 'PartialEq', 'Eq', 'Hash']

type RsSerdeDeriveArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The traits of the standard library that the type derives. */
  traits: string[]
}

/**
 * The `derive` attribute of a struct or an enum, with the two traits of
 * serde after the traits of the standard library, and their import:
 *
 * ```rust
 * #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
 * ```
 */
export class RsSerdeDerive extends RsSnippet {
  attribute: RsAttribute

  constructor({ context, destinationPath, traits }: RsSerdeDeriveArgs) {
    super({ context })

    this.attribute = new RsAttribute({
      name: 'derive',
      arguments: [...traits, 'Serialize', 'Deserialize'],
    })

    this.register({ imports: { serde: ['Deserialize', 'Serialize'] }, destinationPath })
  }

  override toString(): string {
    return `${this.attribute}`
  }
}
