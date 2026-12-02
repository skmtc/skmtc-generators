import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import {
  toPhpDtoDocValue,
  toPhpDtoReadValue,
  toPhpDtoTypeValue,
} from '@skmtc/gen-php-dto'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { DATA_NAME } from './base.ts'
import type { TransportRequest } from './TransportRequest.ts'

type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  request: TransportRequest
}

/**
 * The body of a method whose response has a body: the request is sent,
 * and the decoded JSON of the response is read into the value of the
 * schema.
 *
 * ```php
 * $data = $this->transport->request(…);
 *
 * return Pet::fromArray($data);
 * ```
 *
 * The type, the doc type and the read are the ones that gen-php-dto writes
 * for the schema, so a `$ref` is its model.
 */
export class ResponseRead extends PhpSnippet {
  /** What the method returns: `Pet`, `array`. */
  returnType: Stringable
  /** What an array holds: `@return list<Pet>`. */
  tag: PhpDocTag | undefined
  data: PhpVariable
  request: TransportRequest
  value: PhpReturn

  constructor(
    { context, destinationPath, schema, request }: ResponseReadArgs,
  ) {
    super({ context })

    const args = { schema, required: true, destinationPath, context }
    const docType = toPhpDtoDocValue(args)

    this.returnType = toPhpDtoTypeValue(args)

    this.tag = docType === undefined
      ? undefined
      : new PhpDocTag({ name: 'return', value: docType })

    this.data = new PhpVariable(DATA_NAME)
    this.request = request
    this.value = new PhpReturn(toPhpDtoReadValue(this.data)(args))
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
