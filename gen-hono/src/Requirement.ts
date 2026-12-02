import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type RequirementArgs = {
  context: GenerateContextType
  /** Scheme name to the scopes it asks for. */
  requirement: Record<string, string[]>
}

/** `{"oauth":["users:read"]}`: one security requirement, as a literal. */
export class Requirement extends SnippetBase {
  requirement: Record<string, string[]>

  constructor({ context, requirement }: RequirementArgs) {
    super({ context })

    this.requirement = requirement
  }

  override toString(): string {
    return JSON.stringify(this.requirement)
  }
}
