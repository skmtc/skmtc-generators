import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { ContentSettings } from '@skmtc/core/ContentSettings'
import { createVariable } from '@skmtc/lang-typescript'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'
import { ArktypeBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

export class ArktypeProjection extends ArktypeBase {
  value: ArktypeValue

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.value = toArktypeValue({
      schema,
      required: true,
      destinationPath,
      context
    })

    // The `type(…)` call is what turns a definition into a Type, so it belongs
    // here, once, at the top — values below compose as plain definitions.
    this.register({ imports: { arktype: ['type'] } })
  }

  static schemaToValueFn = (...args: Parameters<typeof toArktypeValue>): ArktypeValue => {
    return toArktypeValue(...args)
  }

  static createIdentifier = createVariable

  override toString(): string {
    return `type(${this.value})`
  }
}
