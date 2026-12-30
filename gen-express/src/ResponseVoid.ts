import type { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { BodyArgument } from './BodyArgument.ts'
import type { ParamsArgument } from './ParamsArgument.ts'

type ResponseVoidArgs = {
  context: GenerateContextType
  serviceName: string
  serviceArgs: List<BodyArgument | ParamsArgument>
}

export class ResponseVoid extends SnippetBase {
  serviceName: string
  serviceArgs: List<BodyArgument | ParamsArgument>

  constructor({ context, serviceName, serviceArgs }: ResponseVoidArgs) {
    super({ context })

    this.serviceName = serviceName
    this.serviceArgs = serviceArgs
  }

  override toString(): string {
    return `await ${this.serviceName}({${this.serviceArgs}})()

    res.status(204).send()`
  }
}
