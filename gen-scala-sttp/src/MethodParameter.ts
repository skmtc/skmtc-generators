import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toScalaCirceValue } from '@skmtc/gen-scala-circe/ScalaCirce'
import { ScalaCircePlace } from '@skmtc/gen-scala-circe/ScalaCircePlace'
import type { ScalaCirceScope } from '@skmtc/gen-scala-circe/ScalaCirceScope'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toParameterTypeName } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final Scala name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
  description: Maybe<string>
  /** Where the type is written: the file of the service declares an inline enum of one value. */
  place: ScalaCircePlace
}

/**
 * One parameter of a method: `petId: Long`, `body: NewPet`,
 * `limit: Option[Long] = None`.
 *
 * Its type is the one that gen-scala-circe writes for the schema, so a
 * `$ref` is the name of its model, and a value that can be absent is an
 * `Option`. A parameter that is not required has the default `None`, so
 * a caller leaves it out. Its description is a `@param` line in the
 * comment of the method.
 */
export class MethodParameter extends ScalaSnippet {
  name: string
  required: boolean
  /** `ScalaDoc` leaves out a parameter whose description is `undefined`, so `nothing` becomes `undefined` here. */
  description: string | undefined
  parameter: ScalaParameter

  constructor(
    { context, destinationPath, name, schema, required, description, place }: MethodParameterArgs,
  ) {
    super({ context })

    this.name = name
    this.required = required
    this.description = description.valueOr(undefined)

    this.parameter = new ScalaParameter({
      name,
      type: toScalaCirceValue(place)({ schema, required, destinationPath, context }),
      required,
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type OperationInputArgs = {
  context: GenerateContextType
  destinationPath: string
  scope: ScalaCirceScope
  /** The name of the method, which the name of an inline enum of one value starts with. */
  methodName: string
  named: NamedParameter
}

/**
 * A path parameter, a query parameter or a header of the document, as a
 * parameter of the method. A path parameter is always required.
 */
export class OperationInput extends MethodParameter {
  constructor({ context, destinationPath, scope, methodName, named }: OperationInputArgs) {
    super({
      context,
      destinationPath,
      name: named.name,
      schema: named.parameter.toSchema(),
      required: named.parameter.location === 'path' || named.parameter.required === true,
      description: named.parameter.description,
      place: new ScalaCircePlace({
        scope,
        name: toParameterTypeName(methodName, named.parameter.name),
      }),
    })
  }
}
