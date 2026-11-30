import { InputParameter, type InputParameterArgs } from './InputParameter.ts'

/**
 * An input as a parameter of the service interface: `verbose: Boolean? = null`.
 * An optional input defaults to `null`, so a caller can leave it out.
 */
export class ServiceParameter extends InputParameter {
  constructor(args: InputParameterArgs) {
    super(args)

    this.defaultValue = args.input.required ? undefined : 'null'
  }
}
