import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import { ShadcnSelectApiBase } from './base.ts'
import { TsProjection } from '@skmtc/gen-typescript'
import { capitalize } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { EnrichmentSchema } from './enrichments.ts'

/**
 * The type of the required parameters of the select, `<Name>Params`: each
 * parameter that the hook requires, from the path, the query, a header or a
 * cookie.
 */
export class RequiredParams extends ShadcnSelectApiBase {
  /** The required parameters, as one object. */
  params: OasObject
  /** The names of the required parameters, as the document has them. */
  names: string[]
  /** The name of the type. `nothing` when the operation has no required parameter. */
  typeName: Maybe<string>

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const all = operation.toParametersObject()

    // The filter reads the `required` of the merged object: a name in the path
    // and in the query is one property, which the path makes required.
    this.params = Object.keys(all.properties)
      .filter(name => !all.required.includes(name))
      .reduce((acc, name) => acc.removeProperty(name), all)

    const selectName = ShadcnSelectApiBase.toIdentifierName({
      operation,
      enrichments: settings.enrichments,
      variant: settings.variant
    })

    const typeName = capitalize(`${selectName}Params`)

    this.names = Object.keys(this.params.properties)

    this.typeName = isEmpty(this.params.properties)
      ? nothing
      : new Present(this.insert({ projection: TsProjection, schema: this.params, name: typeName }).toName())
  }

  override toString(): string {
    return `${this.typeName}`
  }
}
