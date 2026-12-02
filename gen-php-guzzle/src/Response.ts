import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { type PhpDtoValue, toPhpDtoValue } from '@skmtc/gen-php-dto'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { DATA_NAME, toResponseClassName } from './base.ts'
import type { TransportRequest } from './TransportRequest.ts'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  request: TransportRequest
  /** The name of the method. An inline object of the response takes it first. */
  methodName: string
}

/**
 * The body of a method whose response has a body: the request is sent,
 * and the decoded JSON of the response is read into the value of the
 * schema.
 *
 * ```php
 * $data = $this->transport->request(…);
 *
 * return Pet::from($data);
 * ```
 *
 * The type, the doc type and the read are the ones that gen-php-dto writes
 * for the schema, so a `$ref` is its model.
 */
export class ResponseRead extends PhpSnippet {
  /** What the method returns: `Pet`, `array`. */
  returnType: PhpDtoValue
  /** What an array holds: `@return list<Pet>`. */
  tag: PhpDocTag | undefined
  data: PhpVariable
  request: TransportRequest
  value: PhpReturn

  constructor(
    { context, destinationPath, schema, request, methodName }: ResponseReadArgs,
  ) {
    super({ context })

    this.data = new PhpVariable(DATA_NAME)
    this.request = request

    this.returnType = toPhpDtoValue({
      context,
      destinationPath,
      schema,
      required: true,
      inlineName: toResponseClassName(methodName),
      expression: this.data,
    })

    this.tag = this.returnType.doc === undefined
      ? undefined
      : new PhpDocTag({ name: 'return', value: this.returnType.doc })

    this.value = new PhpReturn(this.returnType.read)
  }

  override toString(): string {
    return `${this.data} = ${this.request};

${this.value}`
  }
}

/**
 * The body of a method whose response has no body: the request is sent,
 * and nothing is read.
 *
 * ```php
 * $this->transport->request(…);
 * ```
 */
export class ResponseVoid {
  returnType = 'void'
  tag = undefined
  request: TransportRequest

  constructor(request: TransportRequest) {
    this.request = request
  }

  toString(): string {
    return `${this.request};`
  }
}

/**
 * The body of a method whose response is JSON that the document gives no
 * schema for: the request is sent, and the decoded JSON is returned as it
 * is.
 *
 * ```php
 * return $this->transport->request(…);
 * ```
 */
export class ResponseOpen {
  returnType = 'mixed'
  tag = undefined
  value: PhpReturn

  constructor(request: TransportRequest) {
    this.value = new PhpReturn(request)
  }

  toString(): string {
    return `${this.value}`
  }
}
