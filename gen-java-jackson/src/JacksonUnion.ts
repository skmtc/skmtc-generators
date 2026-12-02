import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasDiscriminator, OasRef, OasSchema } from '@skmtc/core/oas'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { JSON_NODE } from './lib.ts'

type JacksonUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `JsonNode`, the JSON of the value as the API
 * sent it.
 *
 * A Java type cannot be one of several types that do not know of each
 * other: a `String` or a `Pet`. The caller reads the value into the
 * member it expects, with `ObjectMapper.treeToValue`, and makes one with
 * `ObjectMapper.valueToTree`. `Object` would lose the member's type: it
 * reads an object into a `Map`.
 *
 * The members are not rendered: the type does not name them.
 */
export class JacksonUnion extends JavaSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  jsonNode: JavaTypeName

  constructor(
    { context, generatorKey, destinationPath, discriminator, modifiers, schema }: JacksonUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers

    this.jsonNode = new JavaTypeName({ context, destinationPath, qualifiedName: JSON_NODE })
  }

  override toString(): string {
    return `${this.jsonNode}`
  }
}
