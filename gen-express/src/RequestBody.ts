import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import { TsSnippet } from '@skmtc/lang-typescript'
import { ValibotProjection } from '@skmtc/gen-valibot'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RequestBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasRef<'schema'>
}

export class RequestBody extends TsSnippet {
  valibotRequestBodyName: string

  constructor({ context, destinationPath, schema }: RequestBodyArgs) {
    super({ context })

    const insertedRequestBody = context.insert({ projection: ValibotProjection, ref: schema, destinationPath })

    this.valibotRequestBodyName = insertedRequestBody.toName()

    // Register valibot import
    this.register({
      imports: {
        valibot: [{ '*': 'v' }]
      },
      destinationPath
    })
  }

  override toString(): string {
    return `const body = v.parse(${this.valibotRequestBodyName}, req.body)`
  }
}
