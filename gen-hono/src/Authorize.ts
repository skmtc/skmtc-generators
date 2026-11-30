import type { GenerateContextType, OasOperation } from '@skmtc/core'
import { List, type ListArray, TsSnippet } from '@skmtc/lang-typescript'
import { DEPS_PATH } from './base.ts'
import { Requirement } from './Requirement.ts'

type AuthorizeArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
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
  requirements: ListArray<Requirement>

  constructor({ context, operation, destinationPath }: AuthorizeArgs) {
    super({ context })

    this.requirements = List.toArray(
      (operation.security ?? []).map(({ requirement }) =>
        new Requirement({ context, requirement })
      ),
    )

    this.register({ imports: { [DEPS_PATH]: ['authorize'] }, destinationPath })
  }

  override toString(): string {
    return `authorize(${this.requirements})`
  }
}
