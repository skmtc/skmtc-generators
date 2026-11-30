import { toGeneratorOnlyKey } from '@skmtc/core'
import type {
  ContentSettings,
  GenerateContextType,
  RefParts,
  TypeSystemValue,
} from '@skmtc/core'
import { createTypeAlias } from '@skmtc/lang-python'
import { toPydanticType } from './Pydantic.ts'
import { isModelSchema, PydanticBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { PydanticModel } from './PydanticModel.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a class for an object with properties, and a type alias for
 * any other schema.
 *
 * ```python
 * class Order(BaseModel): ...
 * type OrderStatus = Literal["pending", "shipped"]
 * ```
 */
export class PydanticProjection extends PydanticBase {
  value: PydanticModel | TypeSystemValue

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.value = isModelSchema(schema)
      ? new PydanticModel({
        context,
        destinationPath,
        objectSchema: schema,
        generatorKey: toGeneratorOnlyKey({ generatorId: PydanticBase.id }),
      })
      : toPydanticType({ schema, required: true, destinationPath, context })

    // Annotations stay text until they are read, so a model can name one
    // that is defined after it.
    this.register({ imports: { __future__: ['annotations'] } })
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is a type alias.
  static schemaToValueFn = (...args: Parameters<typeof toPydanticType>) => {
    return toPydanticType(...args)
  }

  static createIdentifier = createTypeAlias

  override toString(): string {
    return `${this.value}`
  }
}
