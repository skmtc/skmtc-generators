import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { ShadcnSelectApiBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'

/** The type of the path parameters of the select, `<Name>PathParams`. */
export class PathParams extends ShadcnSelectApiBase {
  /** The names of the path parameters, as the document has them. */
  names: string[]
  /** The name of the type. `nothing` when the path has no parameters. */
  typeName: Maybe<string>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const params = operation.toParametersObject(['path'])

    const selectName = ShadcnSelectApiBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    const typeName = capitalize(`${selectName}PathParams`)

    this.names = Object.keys(params.properties ?? {})

    this.typeName = isEmpty(params.properties)
      ? nothing
      : new Present(this.insert({ projection: TsProjection, schema: params, name: typeName }).toName())
  }

  override toString(): string {
    return `${this.typeName}`
  }
}
