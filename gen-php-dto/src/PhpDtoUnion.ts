import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'

type PhpDtoUnionArgs = {
  context: GenerateContextType
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `mixed`, the value as `json_decode` gave it.
 *
 * The JSON does not say which member a value is, so no code here can make
 * the class of one. The caller reads the value into the member it
 * expects (`Cat::fromArray($pet->owner)`). `json_encode` writes the value
 * back as it is, and writes a class that the caller puts there.
 *
 * `null` is a value of `mixed`, so it has no `?`. The members are not
 * rendered: the type does not name them.
 */
export class PhpDtoUnion extends PhpSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers

  constructor({ context, generatorKey, schema, modifiers }: PhpDtoUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = schema.discriminator?.propertyName
    this.modifiers = modifiers
  }

  override toString(): string {
    return 'mixed'
  }
}
