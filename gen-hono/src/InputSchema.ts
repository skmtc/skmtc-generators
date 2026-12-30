import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toZodValue } from '@skmtc/gen-zod'
import { InputSchemaBase, type InputSchemaParams } from './base.ts'

/**
 * The schema of a part of the request that arrives as text, which the file
 * of the route defines: `getApiUsersIdParams`. It is gen-zod's with
 * `coerce`, which reads a number and a boolean from text.
 */
export class InputSchema extends InputSchemaBase {
  value: TypeSystemValue

  constructor({ context, params, settings }: ParamsProjectionConstructorArgs<InputSchemaParams>) {
    super({ context, params, settings })

    this.value = toZodValue({
      // A form body is often a `$ref`, and a reference to a model does not
      // coerce. So the schema is resolved and defined here.
      schema: params.schema.resolve(),
      required: true,
      destinationPath: settings.exportPath,
      context,
      coerce: true,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
