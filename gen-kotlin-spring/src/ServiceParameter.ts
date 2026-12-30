import { nothing, Present } from '@skmtc/core/Nothing'
import { InputParameter, type OperationInputArgs } from './InputParameter.ts'

/**
 * An input as a parameter of the service interface: `verbose: Boolean? = null`.
 * An optional input defaults to `null`, so a caller can leave it out.
 */
export class ServiceParameter extends InputParameter {
  constructor(args: OperationInputArgs) {
    super({ ...args, defaultValue: args.input.required ? nothing : new Present('null') })
  }
}
