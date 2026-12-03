import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { RubyMethodValue } from '@skmtc/lang-ruby/RubyMethod'
import { toServiceMethodBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodDocumentation } from './MethodDocumentation.ts'
import { MethodSignature } from './MethodSignature.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestBody, RequestCall } from './Request.ts'
import { ResponseValue, ResponseVoid } from './Response.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toServiceMethodBase(Service)

/**
 * The method of an operation: a member of its service.
 *
 * ```ruby
 * # Find a pet by its id.
 * #
 * # GET /pets/{petId}
 * #
 * # @param pet_id [Integer]
 * # @return [Models::Pet]
 * def get_api_pets_pet_id(pet_id:)
 *   response = @client.request(
 *     method: :get,
 *     path: "pets/#{escape(pet_id)}"
 *   )
 *
 *   Models::Pet.from_hash(response)
 * end
 * ```
 *
 * Each parameter is a keyword: the path parameters, the body, the query
 * parameters and the headers. The method returns the value of the
 * response, or `nil` for a response with no body.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Ruby's definition reads it here.
  description: MethodDocumentation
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
        description: requestBody.description,
        contentType,
      })
    )

    const signature = new MethodSignature({ parameters, body })
    const request = new RequestCall({ operation, parameters, body })
    const schema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = schema === undefined
      ? new ResponseVoid(request)
      : new ResponseValue({ context, destinationPath, schema, request })

    this.description = new MethodDocumentation({
      operation,
      signature,
      returns: response.type,
    })

    this.value = new RubyMethodValue({
      parameters: signature.parameters,
      statements: [response],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
