import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { toInputName, toResultName } from './base.ts'

type HandlerTypeArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/**
 * `(input: GetApiUsersIdInput) => GetApiUsersIdResult | Promise<GetApiUsersIdResult>`:
 * the type a hand-written handler is declared with.
 */
export class HandlerType extends SnippetBase {
  inputName: string
  resultName: string

  constructor({ context, operation }: HandlerTypeArgs) {
    super({ context })

    this.inputName = toInputName(operation)
    this.resultName = toResultName(operation)
  }

  override toString(): string {
    return `(input: ${this.inputName}) => ${this.resultName} | Promise<${this.resultName}>`
  }
}
