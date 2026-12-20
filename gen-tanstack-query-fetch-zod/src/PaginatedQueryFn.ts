import { FunctionParameter } from '@skmtc/lang-typescript'
import { FetchRequest } from './FetchRequest.ts'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { capitalize, decapitalize } from '@skmtc/core/strings'
import { OasVoid } from '@skmtc/core/OasVoid'
import { TsProjection } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class PaginatedQueryFn extends TanstackQueryBase {
  parameter: FunctionParameter
  zodResponseName: string
  request: FetchRequest

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const zodResponse = this.insertNormalizedModel(ZodProjection, {
      schema: operation.toSuccessResponse()?.resolve().toSchema() ?? OasVoid.empty(),
      fallbackName: `${decapitalize(settings.identifier.name)}Response`
    })

    this.zodResponseName = zodResponse.identifier.name

    const typeDefinition = this.insertNormalizedModel(TsProjection, {
      schema: operation.toParametersObject(),
      fallbackName: `${capitalize(settings.identifier.name)}Args`
    })

    this.parameter = new FunctionParameter({
      typeDefinition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    this.request = new FetchRequest({ context, operation, responseName: this.zodResponseName })
  }

  override toString(): string {
    return `async () => {
      ${this.request}
    }`
  }
}
