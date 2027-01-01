import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'

/** Arguments for {@link CliChildRef}. */
type CliChildRefArgs = {
  context: GenerateContextType
  /** The child's identifier in its own file. The engine imports it into the group's file. */
  identifier: string
  /** Whether the group's help leaves the child out. It stays callable. */
  hidden: boolean
}

/** A child's `.addCommand(...)` in its group. */
export class CliChildRef extends TsSnippet {
  identifier: string
  hidden: boolean

  constructor({ context, identifier, hidden }: CliChildRefArgs) {
    super({ context })

    this.identifier = identifier
    this.hidden = hidden
  }

  override toString(): string {
    return `.addCommand(${this.identifier}${this.hidden ? ', { hidden: true }' : ''})`
  }
}
