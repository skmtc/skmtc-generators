import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import { ZodProjection } from '@skmtc/gen-zod'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RequestBodyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasRef<'schema'>
}

export class RequestBody extends SnippetBase {
  zodRequestBodyName: string

  constructor({ context, destinationPath, schema }: RequestBodyArgs) {
    super({ context })

    const insertedRequestBody = context.insert({ projection: ZodProjection, ref: schema, destinationPath })

    this.zodRequestBodyName = insertedRequestBody.toName()
  }

  override toString(): string {
    return `  const requestBody = await c.req.json()
  const body = ${this.zodRequestBodyName}.parse(requestBody)
`
  }
}
