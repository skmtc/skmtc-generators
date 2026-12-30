import type { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { BodyArgument } from './BodyArgument.ts'
import type { ParamsArgument } from './ParamsArgument.ts'

type ResponseArgs = {
  context: GenerateContextType
  serviceName: string
  serviceArgs: List<BodyArgument | ParamsArgument>
}

export class Response extends SnippetBase {
  serviceName: string
  serviceArgs: List<BodyArgument | ParamsArgument>

  constructor({ context, serviceName, serviceArgs }: ResponseArgs) {
    super({ context })

    this.serviceName = serviceName
    this.serviceArgs = serviceArgs
  }

  override toString(): string {
    return `const result = await ${this.serviceName}({${this.serviceArgs}})()

    if (!result) {
      return res.status(404).send()
    }

    res.json(result)`
  }
}
