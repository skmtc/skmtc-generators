import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createTypeAlias } from '@skmtc/lang-python'
import { toPydanticDeclaration, toPydanticType } from './Pydantic.ts'
import { PydanticBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  value: TypeSystemValue

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toPydanticDeclaration({
      schema: context.resolveSchemaRefOnce(ref),
      required: true,
      destinationPath,
      context,
    })

    // Annotations stay text until they are read, so a model can name one
    // that is defined after it.
    this.register({ imports: { __future__: ['annotations'] } })
  }

  // These two statics let another generator insert an inline schema with
  // `insert`. Its definition is a type alias, so an object
  // with properties, which only a class can declare, stops the run.
  static schemaToValueFn = (...args: Parameters<typeof toPydanticType>) => {
    return toPydanticType(...args)
  }

  static createIdentifier = createTypeAlias

  override toString(): string {
    return `${this.value}`
  }
}
