import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Stringable } from '@skmtc/core/Stringable'
import type { PhpName } from '@skmtc/lang-php/PhpName'

/** What the router gives to the class of each schema type. */
export type PhpDtoValueArgs<Schema> = {
  context: GenerateContextType
  /** The file that writes the type. */
  destinationPath: string
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The value as `json_decode` gave it: `$attributes['id']`, `$item`. */
  expression: Stringable
  /** The value where `json_encode` reads it: `$this->id`. */
  output: Stringable
  /** The name that an inline object of the schema gives its class. */
  inlineName: PhpName
  /**
   * The pointer of each component with no declaration that is written in
   * place on the way to the schema. A `$ref` back to one of them closes a
   * cycle.
   */
  inPlace: readonly string[]
}
