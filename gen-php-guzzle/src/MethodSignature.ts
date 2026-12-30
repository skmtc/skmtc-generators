import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { type PhpDtoValue, toPhpDtoValue } from '@skmtc/gen-php-dto'
import { PhpDocParam, PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpParameter } from '@skmtc/lang-php/PhpMethod'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { BODY_NAME } from './base.ts'
import type {
  NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type MethodSignatureArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  tags: Maybe<PhpDocTag>[]

  constructor(
    { context, destinationPath, operation, parameters }: MethodSignatureArgs,
  ) {
    const toParameter = ({ parameter, name, required }: NamedParameter) =>
      new MethodParameter({
        context,
        destinationPath,
        name,
        schema: parameter.toSchema(),
        required,
      })

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new MethodParameter({
        context,
        destinationPath,
        name: BODY_NAME,
        schema,
        required: requestBody.required,
      })
    )

    const inDocumentOrder = [
      ...parameters.path.map(toParameter),
      ...body.map((body) => [body]).valueOr([]),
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
  destinationPath: WorkspacePath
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
  type: PhpDtoValue
  parameter: PhpParameter
  tag: Maybe<PhpDocTag>

  constructor(
    { context, destinationPath, name, schema, required }: MethodParameterArgs,
  ) {
    super({ context })

    this.required = required

    this.type = toPhpDtoValue({
      context,
      destinationPath,
      schema,
      required,
      expression: new PhpVariable(name),
    })

    this.parameter = new PhpParameter({
      name,
      type: this.type,
      optional: !required,
      defaultValue: nothing,
      description: nothing,
    })

    this.tag = this.type.doc.map((type) =>
      new PhpDocTag({ name: 'param', value: new PhpDocParam({ type, name }) })
    )
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
