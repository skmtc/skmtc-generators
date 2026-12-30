import type { ToOasOperationIdentifierNameArgs } from '@skmtc/core/oasOperationTypes'
import type { TsIdentifierType } from '@skmtc/lang-typescript'
import { ShadcnSelectApiBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

/** The type of the props of a `ShadcnSelectField`. It is in the file of the field, before it. */
export class ShadcnSelectFieldProps extends ShadcnSelectApiBase {
  static override toIdentifierName({
    operation,
    enrichments,
    variant
  }: ToOasOperationIdentifierNameArgs<EnrichmentSchema>): string {
    const name = ShadcnSelectApiBase.toIdentifierName({ operation, enrichments, variant })

    return `${name}FieldProps`
  }

  static override toIdentifierType(): TsIdentifierType {
    return { type: 'type' }
  }

  override toString(): string {
    return `{
  lens: Lens<string>
  label?: string
  placeholder?: string
}`
  }
}
