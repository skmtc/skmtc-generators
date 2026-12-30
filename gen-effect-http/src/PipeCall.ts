import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Group } from '@skmtc/core/Group'
import type { BodyStep } from './BodyStep.ts'
import type { HeadersStep } from './HeadersStep.ts'
import type { UrlParamsStep } from './UrlParamsStep.ts'

type PipeCallArgs = {
  context: GenerateContextType
  /** The steps, in parentheses. At least one is present. */
  steps: Group<UrlParamsStep | HeadersStep | BodyStep>
}

/** `.pipe(<steps>)`: the steps that a request goes through before it is sent. */
export class PipeCall extends SnippetBase {
  steps: Group<UrlParamsStep | HeadersStep | BodyStep>

  constructor({ context, steps }: PipeCallArgs) {
    super({ context })

    this.steps = steps
  }

  override toString(): string {
    return `.pipe${this.steps}`
  }
}
