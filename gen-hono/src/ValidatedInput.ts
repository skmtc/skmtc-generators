import type { GenerateContextType, OasRef, OasSchema } from '@skmtc/core'
import { ZodProjection } from '@skmtc/gen-zod'
import { ValidatedArgument } from './ValidatedArgument.ts'
import { ValidatedProperty } from './ValidatedProperty.ts'
import { Validator } from './Validator.ts'

/** The parts of a request `@hono/zod-validator` can check. */
export type ValidationTarget = 'param' | 'query' | 'header' | 'cookie' | 'json' | 'form'

type ValidatedInputArgs = {
  context: GenerateContextType
  destinationPath: string
  target: ValidationTarget
  /** The key of the handler's input that holds the value. */
  key: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the schema when the document gives it none. */
  fallbackName: string
}

/**
 * One part of the request that the route checks against a schema of gen-zod:
 * its validator, its property in the handler's input type, and the argument
 * that passes the checked value to the handler.
 */
export class ValidatedInput {
  validator: Validator
  property: ValidatedProperty
  argument: ValidatedArgument

  constructor({ context, destinationPath, target, key, schema, fallbackName }: ValidatedInputArgs) {
    const schemaName = context.insertNormalizedModel(ZodProjection, {
      schema,
      fallbackName,
      destinationPath,
    }).identifier.name

    this.validator = new Validator({ context, destinationPath, target, schemaName })
    this.property = new ValidatedProperty({ context, destinationPath, key, schemaName })
    this.argument = new ValidatedArgument({ context, key, target })
  }
}
