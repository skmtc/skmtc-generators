import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import { toScalaCirceType } from '@skmtc/gen-scala-circe'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaMethod'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final Scala name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `petId: Long`, `body: NewPet`,
 * `limit: Option[Long] = None`.
 *
 * Its type is the one that gen-scala-circe writes for the schema, so a
 * `$ref` is the name of its model, and a value that can be absent is an
 * `Option`. A parameter that is not required has the default `None`, so
 * a caller leaves it out.
 */
export class MethodParameter extends ScalaSnippet {
  required: boolean
  parameter: ScalaParameter

  constructor({ context, destinationPath, name, schema, required }: MethodParameterArgs) {
    super({ context })

    this.required = required

    this.parameter = new ScalaParameter({
      name,
      type: toScalaCirceType({ schema, required, destinationPath, context }),
      defaultValue: required ? undefined : 'None',
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}
