import type { Stringable } from '@skmtc/core/Stringable'
import { ResponseParse } from './ResponseParse.ts'
import { FunctionParameter } from '@skmtc/lang-typescript'
import { FetchRequest } from './FetchRequest.ts'
import { capitalize } from '@skmtc/core/strings'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { TsProjection, TsVoid } from '@skmtc/gen-typescript'
import { TanstackQueryBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ZodProjection } from '@skmtc/gen-zod'

export class MutationFn extends TanstackQueryBase {
  parameter: FunctionParameter
  /** The type of what the mutation gives: the model of the success response, or `void`. */
  responseType: Stringable
  tsArgsName: string
  request: FetchRequest

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const parametersObject = operation.toParametersObject()

    const argsObject = operation
      .toRequestBodySchema()
      .map(schema => parametersObject.addProperty({ name: 'body', schema, required: true }))
      .valueOr(parametersObject)

    const typeDefinition = this.insert({ projection: TsProjection, schema: argsObject, name: `${capitalize(settings.identifier.name)}Args` })

    this.tsArgsName = typeDefinition.toName()

    this.parameter = new FunctionParameter({
      typeDefinition: typeDefinition.definition,
      destructure: true,
      required: true,
      skipEmpty: true
    })

    const read = operation
      .toSuccessSchema()
      .map(ref => this.insert({ projection: ZodProjection, ref }))
      .map(model => new ResponseParse({ context, schemaName: model.toName() }))

    this.responseType = operation
      .toSuccessSchema()
      .map(ref => this.insert({ projection: TsProjection, ref }).toIdentifier())
      .valueOr(new TsVoid({ context }))

    this.request = new FetchRequest({ context, operation, read })
  }

  override toString(): string {
    return `async (${this.parameter}) => {
      ${this.request}
    }`
  }
}
