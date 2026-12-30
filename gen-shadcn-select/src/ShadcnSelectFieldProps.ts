import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs
} from '@skmtc/core/oasOperationTypes'
import type { Maybe } from '@skmtc/core/Nothing'
import { createVariable, type TsIdentifierType } from '@skmtc/lang-typescript'
import { ShadcnSelectApiBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { RequiredParams } from './RequiredParams.ts'
import { ParamsIntersection } from './ParamsIntersection.ts'

/** The type of the props of a `ShadcnSelectField`. It is in the file of the field, before it. */
export class ShadcnSelectFieldProps extends ShadcnSelectApiBase {
  /**
   * The required parameters, which the field passes on to the select.
   * `nothing` when the operation has none.
   */
  params: Maybe<ParamsIntersection>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.params = new RequiredParams({
      context,
      operation,
      settings: { ...settings, identifier: createVariable('params') }
    }).typeName.map(typeName => new ParamsIntersection({ context, typeName }))
  }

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
}${this.params}`
  }
}
