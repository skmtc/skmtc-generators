import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import {
  RubyKeywordParameter,
  RubyMethodValue,
  RubyPositionalParameter,
} from '@skmtc/lang-ruby/RubyMethod'
import { toRubyOasOperationProjectionBase } from '@skmtc/lang-ruby/toRubyOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { toMethodName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodDocumentation } from './MethodDocumentation.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestBody, RequestCall } from './Request.ts'
import { ResponseRead, ResponseVoid } from './Response.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toRubyOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'method' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```ruby
 * # Find a pet by its id.
 * #
 * # GET /pets/{petId}
 * #
 * # @param pet_id [Integer]
 * # @return [Pet]
 * def get_api_pets_pet_id(pet_id)
 *   response = @client.request(
 *     :get,
 *     "pets/#{escape(pet_id)}"
 *   )
 *
 *   Pet.from_hash(response)
 * end
 * ```
 *
 * The parameters are each path parameter and the body by their place,
 * and each query parameter and header by its name. The method returns
 * the value of the response, or `nil` for a response with no body.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Ruby's definition reads it here.
  description: MethodDocumentation
  response: ResponseRead | ResponseVoid
  value: RubyMethodValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters({
      context,
      destinationPath,
      operation,
    })

    const body = operation.toRequestBody((
      { schema, requestBody, contentType },
    ) =>
      new RequestBody({
        context,
        destinationPath,
        schema,
        required: requestBody.required === true,
        contentType,
      })
    )

    const request = new RequestCall({ operation, parameters, body })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    this.response = responseSchema === undefined
      ? new ResponseVoid(request)
      : new ResponseRead({
        context,
        destinationPath,
        schema: responseSchema,
        request,
      })

    this.description = new MethodDocumentation({
      operation,
      parameters,
      body,
      returns: this.response.type,
    })

    this.value = new RubyMethodValue({
      parameters: [
        ...parameters.path.map(({ name }) =>
          new RubyPositionalParameter({ name })
        ),
        body?.parameter,
        ...[...parameters.query, ...parameters.header].map((parameter) =>
          new RubyKeywordParameter(parameter)
        ),
      ],
      statements: [this.response],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
