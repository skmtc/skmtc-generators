import { List } from '@skmtc/core/List'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpClassName } from '@skmtc/lang-php/PhpClassName'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpFunctionValue } from '@skmtc/lang-php/PhpFunctionValue'
import type { PhpListItem } from '@skmtc/lang-php/PhpList'
import {
  API_EXCEPTION_NAME,
  API_EXCEPTION_PATH,
  GUZZLE_EXCEPTION,
  JSON_EXCEPTION,
  toServiceMethodBase,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodSignature } from './MethodSignature.ts'
import { OperationParameters } from './OperationParameters.ts'
import { OperationResult } from './OperationSupport.ts'
import { ResponseOpen, ResponseRead, ResponseVoid } from './Response.ts'
import { Service } from './Service.ts'
import { TransportRequest } from './TransportRequest.ts'

// `base.ts` has the name of a method. It takes the Index here, so it does
// not import the class of the service.
const ServiceMethodBase = toServiceMethodBase(Service)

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
    const methodName = this.settings.identifier.name

    const parameters = new OperationParameters(operation)

    const signature = new MethodSignature({
      context,
      destinationPath,
      operation,
      parameters,
      methodName,
    })

    const request = new TransportRequest({ operation, parameters })

    const { schema, hasBody } = new OperationResult(operation)

    const unread = hasBody
      ? new ResponseOpen(request)
      : new ResponseVoid(request)

    const response = schema === undefined ? unread : new ResponseRead({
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
  paragraphs: List

  constructor(operation: OasOperation) {
    this.paragraphs = new List<Stringable>([
      operation.summary.or(operation.description),
      new RequestLine(operation),
    ], '\n\n')
  }

  toString(): string {
    return `${this.paragraphs}`
  }
}

/** The method and the path of an operation, as the document writes them: `GET /pets/{petId}`. */
class RequestLine {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `${this.method} ${this.path}`
  }
}
