import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { JSON_VALUE } from './base.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'

type SwiftCodableUnionArgs = {
  context: GenerateContextType
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `JSONValue`, the JSON of the value as the API
 * sent it.
 *
 * `Codable` cannot tell which member a value is: it reads an object into
 * the first struct that has its required keys, and leaves out the keys
 * that the struct does not have. So the union keeps the whole value, and
 * the caller reads it into the member it expects
 * (`try pet.decode(Cat.self)`).
 *
 * The members are not rendered: the type does not name them.
 */
export class SwiftCodableUnion extends SwiftSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, schema, modifiers }: SwiftCodableUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = schema.discriminator?.propertyName
    this.modifiers = modifiers
    this.annotation = new SwiftCodableOptional({ type: JSON_VALUE, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
