import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { toKotlinValue } from '@skmtc/gen-kotlin-jackson'
import { KtFunctionParameter } from '@skmtc/lang-kotlin'
import type { OperationInput } from './OperationInputs.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export type OperationInputArgs = {
  context: GenerateContextType
  /** The file the parameter renders into. Its type registers its imports there. */
  destinationPath: WorkspacePath
  input: OperationInput
}

export type InputParameterArgs = OperationInputArgs & {
  /** The value that the parameter has when the caller gives none. */
  defaultValue: Maybe<Stringable>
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
  constructor({ context, destinationPath, input, defaultValue }: InputParameterArgs) {
    super({
      name: input.name,
      type: toKotlinValue({
        schema: input.schema,
        destinationPath,
        required: input.required,
        context
      }),
      defaultValue
    })
  }
}
