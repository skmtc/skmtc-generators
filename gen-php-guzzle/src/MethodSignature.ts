import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toPhpDtoDocValue, toPhpDtoTypeValue } from '@skmtc/gen-php-dto'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpParameter } from '@skmtc/lang-php/PhpMethod'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { BODY_NAME } from './base.ts'
import type {
  NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'

type MethodSignatureArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  parameters: OperationParameters
}

/**
 * The parameters of a method, in the order of its signature, and their
 * doc tags.
 *
 * The document gives the path parameters, the body, the query parameters
 * and the headers. PHP wants each parameter with a default after each one
 * with none, so the required ones are first. A caller names an optional
 * one: `getApiPets(limit: 10)`.
 */
export class MethodSignature {
  parameters: MethodParameter[]
  tags: (PhpDocTag | undefined)[]

  constructor(
    { context, destinationPath, operation, parameters }: MethodSignatureArgs,
  ) {
    const toParameter = ({ parameter, name }: NamedParameter) =>
      new MethodParameter({
        context,
        destinationPath,
        name,
        schema: parameter.toSchema(),
        required: parameter.required === true,
      })

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new MethodParameter({
        context,
        destinationPath,
        name: BODY_NAME,
        schema,
        required: requestBody.required === true,
      })
    )

    const inDocumentOrder = [
      ...parameters.path.map(toParameter),
      ...(body === undefined ? [] : [body]),
      ...parameters.query.map(toParameter),
      ...parameters.header.map(toParameter),
    ]

    this.parameters = [
      ...inDocumentOrder.filter(({ required }) => required),
      ...inDocumentOrder.filter(({ required }) => !required),
    ]

    this.tags = this.parameters.map(({ tag }) => tag)
  }
}

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final PHP name, with no `$`. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `int $petId`, `NewPet $body`,
 * `?int $limit = null`.
 *
 * Its type is the one that gen-php-dto writes for the schema, so a `$ref`
 * is the name of its model. A parameter that can be absent has the default
 * `null`. An array has a doc tag that says what it holds:
 * `@param list<string>|null $tags`.
 */
export class MethodParameter extends PhpSnippet {
  required: boolean
  parameter: PhpParameter
  tag: PhpDocTag | undefined

  constructor(
    { context, destinationPath, name, schema, required }: MethodParameterArgs,
  ) {
    super({ context })

    const args = { schema, required, destinationPath, context }
    const docType = toPhpDtoDocValue(args)

    this.required = required

    this.parameter = new PhpParameter({
      name,
      type: toPhpDtoTypeValue(args),
      defaultValue: required ? undefined : 'null',
    })

    this.tag = docType === undefined ? undefined : new PhpDocTag({
      name: 'param',
      value: new ParameterDoc({ type: docType, name }),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ParameterDocArgs = {
  type: Stringable
  name: string
}

/** What a `@param` tag says: the type and the parameter (`list<string>|null $tags`). */
class ParameterDoc {
  type: Stringable
  variable: PhpVariable

  constructor({ type, name }: ParameterDocArgs) {
    this.type = type
    this.variable = new PhpVariable(name)
  }

  toString(): string {
    return `${this.type} ${this.variable}`
  }
}
