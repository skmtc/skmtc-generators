import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY } from './base.ts'
import { JSON_NODE } from './lib.ts'

type JacksonUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasUnion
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
  jsonNode: JavaTypeName

  constructor({ context, destinationPath, schema }: JacksonUnionArgs) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })

    this.jsonNode = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_NODE,
    })
  }

  override toString(): string {
    return `${this.jsonNode}`
  }
}
