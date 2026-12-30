import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasSecurityRequirement } from '@skmtc/core/OasSecurityRequirement'
import { List } from '@skmtc/core/List'
import { TsSnippet } from '@skmtc/lang-typescript'
import { DEPS_PATH } from './base.ts'
import { Requirement } from './Requirement.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type AuthorizeArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The security requirements that apply to the operation. */
  requirements: OasSecurityRequirement[]
}

/**
 * `authorize([{ bearerAuth: [] }])`: the security requirements of the
 * operation, as the document states them, given to the hand-written
 * `authorize`. Which schemes and scopes an operation asks for is in the
 * document. How a credential is checked is not.
 *
 * A caller that satisfies any one requirement is let in, and each scheme of
 * that requirement must hold. `{}` asks for nothing, so every caller
 * satisfies it.
 */
export class Authorize extends TsSnippet {
  requirements: List<Requirement>

  constructor({ context, destinationPath, requirements }: AuthorizeArgs) {
    super({ context })

    this.requirements = new List(
      requirements.map(({ requirement }) => new Requirement({ context, requirement })),
    )

    this.register({ imports: { [DEPS_PATH]: ['authorize'] }, destinationPath })
  }

  override toString(): string {
    return `authorize([${this.requirements}])`
  }
}
