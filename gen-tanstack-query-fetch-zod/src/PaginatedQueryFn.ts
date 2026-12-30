import { ResponseParse } from './ResponseParse.ts'
import { FunctionParameter } from '@skmtc/lang-typescript'
import { FetchRequest } from './FetchRequest.ts'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { capitalize } from '@skmtc/core/strings'
import { TsProjection } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class PaginatedQueryFn extends TanstackQueryBase {
  parameter: FunctionParameter
  request: FetchRequest

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const read = operation
      .toSuccessSchema()
      .map(ref => this.insert({ projection: ZodProjection, ref }))
      .map(model => new ResponseParse({ context, schemaName: model.toName() }))

    const typeDefinition = this.insert({ projection: TsProjection, schema: operation.toParametersObject(), name: `${capitalize(settings.identifier.name)}Args` })

    this.parameter = new FunctionParameter({
      typeDefinition: typeDefinition.definition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    this.request = new FetchRequest({ context, operation, read })
  }

  override toString(): string {
    return `async () => {
      ${this.request}
    }`
  }
}
