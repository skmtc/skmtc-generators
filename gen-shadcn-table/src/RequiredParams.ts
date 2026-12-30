import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { ShadcnTableBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'
import { ParamsParameter } from './ParamsParameter.ts'

/**
 * The parameter of the table, `props: <Name>Params`: each parameter that the
 * hook requires, from the path, the query, a header or a cookie.
 */
export class RequiredParams extends ShadcnTableBase {
  /** The names of the required parameters, as the document has them. */
  names: string[]
  /** The parameter of the function. `nothing` when the operation has no required parameter. */
  parameter: Maybe<ParamsParameter>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const all = operation.toParametersObject()

    // The filter reads the `required` of the merged object: a name in the path
    // and in the query is one property, which the path makes required.
    const params = Object.keys(all.properties)
      .filter(name => !all.required.includes(name))
      .reduce((acc, name) => acc.removeProperty(name), all)

    const tableName = ShadcnTableBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    const typeName = capitalize(`${tableName}Params`)

    this.names = Object.keys(params.properties)

    this.parameter = isEmpty(params.properties)
      ? nothing
      : new Present(
        new ParamsParameter({
          context,
          typeName: this.insert({ projection: TsProjection, schema: params, name: typeName }).toName()
        })
      )
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
