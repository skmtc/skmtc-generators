import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { withVariant } from '@skmtc/core/withVariant'
import { PhpClassName } from '@skmtc/lang-php/PhpClassName'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpFunctionValue } from '@skmtc/lang-php/PhpFunctionValue'
import { PhpList, type PhpListItem } from '@skmtc/lang-php/PhpList'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { toPhpOasOperationProjectionBase } from '@skmtc/lang-php/toPhpOasOperationProjectionBase'
import {
  API_EXCEPTION_NAME,
  API_EXCEPTION_PATH,
  GENERATOR_ID,
  GUZZLE_EXCEPTION,
  JSON_EXCEPTION,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodSignature } from './MethodSignature.ts'
import { OperationParameters } from './OperationParameters.ts'
import { ResponseRead, ResponseVoid } from './Response.ts'
import { Service } from './Service.ts'
import { TransportRequest } from './TransportRequest.ts'

const ServiceMethodBase = toPhpOasOperationProjectionBase<EnrichmentSchema>({
  id: GENERATOR_ID,
  // From the method and the path, never from `operationId`:
  // `GET /pets/{petId}` is `getApiPetsPetId`.
  toIdentifierName: ({ operation, variant }) =>
    new PhpName(withVariant(toEndpointName(operation), variant))
      .toVariableName(),
  toIdentifierType: () => ({ type: 'method', typeName: 'public' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```php
 * /**
 *  * Find a pet by its id.
 *  *
 *  * GET /pets/{petId}
 *  *
 *  * @throws ApiException
 *  * @throws GuzzleException
 *  * @throws JsonException
 *  *\/
 * public function getApiPetsPetId(int $petId): Pet
 * {
 *     $data = $this->transport->request(
 *         method: 'GET',
 *         path: ApiTransport::expandPath('pets/%s', $petId),
 *     );
 *
 *     return Pet::from($data);
 * }
 * ```
 *
 * The parameters are each path parameter, the body, each query parameter
 * and each header. The method returns the value of the response when it
 * has a body. A response with a status that is not 2xx is an
 * `ApiException`.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The doc comment above the declaration: PHP's definition reads both here.
  description: MethodDescription
  tags: PhpListItem<PhpDocTag>[]
  value: PhpFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    // An inline body and an inline response are classes named after the method.
    const methodName = new PhpName(this.settings.identifier.name)

    const parameters = new OperationParameters(operation)

    const signature = new MethodSignature({
      context,
      destinationPath,
      operation,
      parameters,
      methodName,
    })

    const request = new TransportRequest({ operation, parameters })

    const schema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = schema === undefined
      ? new ResponseVoid(request)
      : new ResponseRead({
        context,
        destinationPath,
        schema,
        request,
        methodName,
      })

    this.description = new MethodDescription(operation)

    this.tags = [
      ...signature.tags,
      response.tag,
      new PhpDocTag({ name: 'throws', value: API_EXCEPTION_NAME }),
      ...[GUZZLE_EXCEPTION, JSON_EXCEPTION].map((exception) =>
        new PhpDocTag({
          name: 'throws',
          value: PhpClassName.parse(exception).short,
        })
      ),
    ]

    this.value = new PhpFunctionValue({
      parameters: signature.parameters,
      returnType: response.returnType,
      statements: [response],
    })

    this.register({
      imports: [
        { name: API_EXCEPTION_NAME, path: API_EXCEPTION_PATH },
        GUZZLE_EXCEPTION,
        JSON_EXCEPTION,
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * The text of the doc comment of a method: what the document says the
 * operation does, and its method and path as the document writes them.
 *
 * ```
 * Find a pet by its id.
 *
 * GET /pets/{petId}
 * ```
 */
class MethodDescription {
  summary: string | undefined
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.summary = operation.summary ?? operation.description
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `${
      PhpList.toParagraphs([this.summary, `${this.method} ${this.path}`])
    }`
  }
}
