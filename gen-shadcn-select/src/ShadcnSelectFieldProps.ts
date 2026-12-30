import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs
} from '@skmtc/core/oasOperationTypes'
import type { Maybe } from '@skmtc/core/Nothing'
import { createVariable, type TsIdentifierType } from '@skmtc/lang-typescript'
import { ShadcnSelectApiBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { PathParams } from './PathParams.ts'
import { PathParamsIntersection } from './PathParamsIntersection.ts'

/** The type of the props of a `ShadcnSelectField`. It is in the file of the field, before it. */
export class ShadcnSelectFieldProps extends ShadcnSelectApiBase {
  /** The path parameters, which the field passes on to the select. `nothing` when the path has none. */
  pathParams: Maybe<PathParamsIntersection>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    this.pathParams = new PathParams({
      context,
      operation,
      settings: { ...settings, identifier: createVariable('pathParams') }
    }).typeName.map(typeName => new PathParamsIntersection({ context, typeName }))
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
}${this.pathParams}`
  }
}
