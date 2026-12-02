import type { GenerateContextType } from '@skmtc/core/generate'
import { toKotlinValue } from '@skmtc/gen-kotlin-jackson'
import { KtFunctionParameter } from '@skmtc/lang-kotlin'
import type { OperationInput } from './OperationInputs.ts'

export type InputParameterArgs = {
  context: GenerateContextType
  /** The file the parameter renders into. Its type registers its imports there. */
  destinationPath: string
  input: OperationInput
}

/**
 * An input as a parameter of a method: `verbose: Boolean?`. The scaffold's
 * `override fun` uses it as it is, because an override repeats neither a
 * default value nor a binding.
 *
 * The type comes from gen-kotlin-jackson's router and registers its imports
 * against `destinationPath`, so each file builds its own parameters.
 */
export class InputParameter extends KtFunctionParameter {
  constructor({ context, destinationPath, input }: InputParameterArgs) {
    super({
      name: input.name,
      type: toKotlinValue({
        schema: input.schema,
        destinationPath,
        required: input.required,
        context
      })
    })
  }
}
