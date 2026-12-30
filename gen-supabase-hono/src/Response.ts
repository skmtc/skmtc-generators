import type { List } from '@skmtc/core/List'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { BodyArgument } from './BodyArgument.ts'
import type { ContextArgument } from './ContextArgument.ts'
import type { ParamsArgument } from './ParamsArgument.ts'

type ResponseArgs = {
  context: GenerateContextType
  serviceName: string
  serviceArgs: List<ContextArgument | BodyArgument | ParamsArgument>
  destinationPath: WorkspacePath
}

export class Response extends SnippetBase {
  serviceName: string
  serviceArgs: List<ContextArgument | BodyArgument | ParamsArgument>

  constructor({ context, serviceName, serviceArgs }: ResponseArgs) {
    super({ context })

    this.serviceName = serviceName
    this.serviceArgs = serviceArgs
  }

  override toString(): string {
    return `const res = await ${this.serviceName}({${this.serviceArgs}})()

    if(!res){
      return c.body(null, 404)
    }

    return c.json(res)
`
  }
}
