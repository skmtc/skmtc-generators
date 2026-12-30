import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { ShadcnTableBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'
import { PathParamsParameter } from './PathParamsParameter.ts'

export class PathParams extends ShadcnTableBase {
  /** The names of the path parameters, as the document has them. */
  names: string[]
  /** The parameter of the function. `nothing` when the path has no parameters. */
  parameter: Maybe<PathParamsParameter>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const params = operation.toParametersObject(['path'])

    const tableName = ShadcnTableBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    const typeName = capitalize(`${tableName}PathParams`)

    this.names = Object.keys(params.properties ?? {})

    this.parameter = isEmpty(params.properties)
      ? nothing
      : new Present(
        new PathParamsParameter({
          context,
          typeName: this.insert({ projection: TsProjection, schema: params, name: typeName }).toName()
        })
      )
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
