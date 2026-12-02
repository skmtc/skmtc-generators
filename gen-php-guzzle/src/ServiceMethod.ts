import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpFunctionValue } from '@skmtc/lang-php/PhpFunctionValue'
import { PhpList, type PhpListItem } from '@skmtc/lang-php/PhpList'
import { toPhpOasOperationProjectionBase } from '@skmtc/lang-php/toPhpOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  API_EXCEPTION_NAME,
  API_EXCEPTION_PATH,
  GUZZLE_EXCEPTION,
  toMethodName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodSignature } from './MethodSignature.ts'
import { OperationParameters } from './OperationParameters.ts'
import { ResponseRead, ResponseVoid } from './Response.ts'
import { Service } from './Service.ts'
import { TransportRequest } from './TransportRequest.ts'

const ServiceMethodBase = toPhpOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toMethodName(operation, variant),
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
 *  *\/
 * public function getApiPetsPetId(int $petId): Pet
 * {
 *     $data = $this->transport->request(
 *         method: 'GET',
 *         path: Transport::expandPath('pets/%s', $petId),
 *     );
 *
 *     return Pet::fromArray($data);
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
  description: string
  tags: PhpListItem<PhpDocTag>[]
  value: PhpFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation)

    const signature = new MethodSignature({
      context,
      destinationPath,
      operation,
      parameters,
    })

    const request = new TransportRequest({
      context,
      destinationPath,
      operation,
      parameters,
    })

    const schema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = schema === undefined
      ? new ResponseVoid(request)
      : new ResponseRead({ context, destinationPath, schema, request })

    this.description = `${
      PhpList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ])
    }`

    this.tags = [
      ...signature.tags,
      response.tag,
      new PhpDocTag({ name: 'throws', value: API_EXCEPTION_NAME }),
      new PhpDocTag({ name: 'throws', value: new GuzzleExceptionName() }),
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
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The method and the path of an operation, as the document writes them: `GET /pets/{petId}`. */
class Route {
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

/** The error of Guzzle as the file names it after its `use` line: `GuzzleException`. */
class GuzzleExceptionName {
  toString(): string {
    return GUZZLE_EXCEPTION.slice(GUZZLE_EXCEPTION.lastIndexOf('\\') + 1)
  }
}
