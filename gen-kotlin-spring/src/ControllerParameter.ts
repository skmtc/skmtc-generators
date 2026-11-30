import { InputParameter, type InputParameterArgs } from './InputParameter.ts'
import { SpringBinding } from './SpringBinding.ts'

/**
 * An input as a parameter of the controller method, with the annotation that
 * binds it: `@RequestParam("verbose") verbose: Boolean?`.
 */
export class ControllerParameter extends InputParameter {
  constructor(args: InputParameterArgs) {
    super(args)

    this.annotations = [new SpringBinding(args)]
  }
}
