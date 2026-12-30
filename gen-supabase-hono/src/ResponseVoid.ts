import type { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { BodyArgument } from './BodyArgument.ts'
import type { ContextArgument } from './ContextArgument.ts'
import type { ParamsArgument } from './ParamsArgument.ts'

type ResponseVoidArgs = {
  context: GenerateContextType
  serviceName: string
  serviceArgs: List<ContextArgument | BodyArgument | ParamsArgument>
}

export class ResponseVoid extends SnippetBase {
  serviceName: string
  serviceArgs: List<ContextArgument | BodyArgument | ParamsArgument>

  constructor({ context, serviceName, serviceArgs }: ResponseVoidArgs) {
    super({ context })

    this.serviceName = serviceName
    this.serviceArgs = serviceArgs
  }

  override toString(): string {
    return `    await ${this.serviceName}({${this.serviceArgs}})()
      
    return c.body(null, 204)`
  }
}
