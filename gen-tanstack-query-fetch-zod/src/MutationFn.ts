import { FunctionParameter } from '@skmtc/lang-typescript'
import { FetchRequest } from './FetchRequest.ts'
import { capitalize, decapitalize } from '@skmtc/core/strings'
import { OasVoid } from '@skmtc/core/OasVoid'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TsProjection } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class MutationFn extends TanstackQueryBase {
  parameter: FunctionParameter
  zodResponseName: string
  tsResponseName: string
  tsArgsName: string
  request: FetchRequest

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const parametersObject = operation.toParametersObject()

    const parametersWithBody = operation.toRequestBody(({ schema }) => {
      return parametersObject.addProperty({ name: 'body', schema, required: true })
    })

    const typeDefinition = this.insertNormalizedModel(TsProjection, {
      schema: parametersWithBody ?? parametersObject,
      fallbackName: `${capitalize(settings.identifier.name)}Args`
    })

    this.tsArgsName = typeDefinition.identifier.name

    this.parameter = new FunctionParameter({
      typeDefinition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    const zodResponse = this.insertNormalizedModel(ZodProjection, {
      schema: operation.toSuccessResponse()?.resolve().toSchema() ?? OasVoid.empty(),
      fallbackName: `${decapitalize(settings.identifier.name)}Response`
    })

    this.zodResponseName = zodResponse.identifier.name

    const tsResponse = this.insertNormalizedModel(TsProjection, {
      schema: operation.toSuccessResponse()?.resolve().toSchema() ?? OasVoid.empty(),
      fallbackName: `${capitalize(settings.identifier.name)}Response`
    })

    this.tsResponseName = tsResponse.identifier.name

    this.request = new FetchRequest({ context, operation, responseName: this.zodResponseName })
  }

  override toString(): string {
    return `async (${this.parameter}) => {
      ${this.request}
    }`
  }
}
