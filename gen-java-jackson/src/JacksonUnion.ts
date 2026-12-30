import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY, toSealedUnions } from './base.ts'
import type { JacksonModel } from './Jackson.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonSealedUnion } from './JacksonSealedUnion.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import { JSON_NODE } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  model: Maybe<JacksonModel>
}

/**
 * A `oneOf` or an `anyOf`.
 *
 * Where the union is the model of a file and its discriminator picks
 * each member, it is a sealed interface that each member implements:
 * see `JacksonSealedUnion`.
 *
 * Any other union is `JsonNode`, the JSON of the value as the API sent
 * it. A Java type cannot be one of several types that do not know of
 * each other: a `String` or a `Pet`. The caller reads the value into the
 * member it expects, with `ObjectMapper.treeToValue`, and makes one with
 * `ObjectMapper.valueToTree`. `Object` would lose the member's type: it
 * reads an object into a `Map`. The members are then not rendered: the
 * type does not name them.
 */
export class JacksonUnion extends JacksonDeclarable {
  type: ModelUnion | JsonNodeType

  constructor({ context, destinationPath, schema, model }: JacksonUnionArgs) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: schema.stackTrail.clone(),
    })

    this.type = model
      .map((model) => new ModelUnion({ context, destinationPath, schema, model }))
      .valueOrElse(() => new JsonNodeType({ context, destinationPath }))
  }

  override toString(): string {
    return `${this.type}`
  }
}

type JsonNodeTypeArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
}

/** `JsonNode`, with its import. */
class JsonNodeType extends JavaTypeName {
  constructor({ context, destinationPath }: JsonNodeTypeArgs) {
    super({ context, destinationPath, qualifiedName: JSON_NODE })
  }
}

type ModelUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  model: JacksonModel
}

/**
 * A union that is the model of a file: a sealed interface, or a record
 * with the one component `value` of the type `JsonNode`.
 */
class ModelUnion {
  declaration: JacksonSealedUnion | JacksonValueRecord

  constructor({ context, destinationPath, schema, model }: ModelUnionArgs) {
    this.declaration = Maybe.fromUndefined(toSealedUnions(context).unions.get(model.schemaName))
      .map((sealed) =>
        new JacksonSealedUnion({
          context,
          destinationPath,
          name: model.name,
          description: schema.description,
          sealed,
        })
      )
      .valueOrElse(() =>
        new JacksonValueRecord({
          context,
          destinationPath,
          name: model.name,
          description: schema.description,
          type: new JsonNodeType({ context, destinationPath }),
        })
      )
  }

  toString(): string {
    return `${this.declaration}`
  }
}
