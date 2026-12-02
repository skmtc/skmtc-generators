import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import { createType } from '@skmtc/lang-typescript'
import { toTsValue } from './Ts.ts'
import { TypescriptBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

export class TsProjection extends TypescriptBase {
  value: TypeSystemValue
  constructor({ context, ref, settings }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.value = toTsValue({
      schema,
      required: true,
      destinationPath: settings.exportPath,
      context
    })
  }

  static schemaToValueFn = (...args: Parameters<typeof toTsValue>) => {
    return toTsValue(...args)
  }

  static createIdentifier = createType

  override toString() {
    return `${this.value}`
  }
}
