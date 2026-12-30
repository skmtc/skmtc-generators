import type { GenerateContextType } from '@skmtc/core/generate'
import { RsDerive } from '@skmtc/lang-rust/RsDerive'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The traits of a struct and of an enum that holds values. `Eq` and `Hash`
 * are not here: a float has neither.
 */
export const VALUE_TRAITS = ['Debug', 'Clone', 'PartialEq']

/** The traits of an enum of string values, which is a small value with no data. */
export const ENUM_TRAITS = ['Debug', 'Clone', 'Copy', 'PartialEq', 'Eq', 'Hash']

/** The two traits of serde: a type that derives both is written and read. */
export const SERDE_TRAITS = ['Serialize', 'Deserialize']

type RsSerdeDeriveArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The traits of the standard library. */
  traits: string[]
  /** The traits of serde that the compiler writes for the type. */
  serdeTraits?: string[]
}

/**
 * The `derive` attribute of a model, with the import of the two traits of
 * serde:
 *
 * ```rust
 * #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
 * ```
 */
export class RsSerdeDerive extends RsSnippet {
  derive: RsDerive

  constructor({ context, destinationPath, traits, serdeTraits = SERDE_TRAITS }: RsSerdeDeriveArgs) {
    super({ context })

    this.derive = new RsDerive([...traits, ...serdeTraits])

    // A type that derives one of the two implements the other by hand.
    this.register({ imports: { serde: SERDE_TRAITS }, destinationPath })
  }

  override toString(): string {
    return `${this.derive}`
  }
}
