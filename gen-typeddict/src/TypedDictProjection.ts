import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createTypeAlias } from '@skmtc/lang-python'
import { toTypedDictDeclaration, toTypedDictType } from './TypedDict.ts'
import { TypedDictBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a `TypedDict` for an object with properties, and a type
 * alias for any other schema.
 *
 * ```python
 * class OrderTypedDict(TypedDict): ...
 * type OrderStatusTypedDict = Literal["pending", "shipped"]
 * ```
 */
export class TypedDictProjection extends TypedDictBase {
  value: TypeSystemValue

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toTypedDictDeclaration(settings.identifier.name)({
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
  // with properties, which only a `TypedDict` can declare, stops the run.
  static schemaToValueFn = (...args: Parameters<typeof toTypedDictType>) => {
    return toTypedDictType(...args)
  }

  static createIdentifier = createTypeAlias

  override toString(): string {
    return `${this.value}`
  }
}
