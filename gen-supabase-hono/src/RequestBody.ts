import { SnippetBase } from '@skmtc/core/SnippetBase'
import { decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import { ZodProjection } from '@skmtc/gen-zod'

type RequestBodyArgs = {
  context: GenerateContextType
  serviceName: string
  destinationPath: string
  requestBodySchema: OasSchema | OasRef<'schema'> | undefined
}

export class RequestBody extends SnippetBase {
  zodRequestBodyName: string | null

  constructor({ context, serviceName, destinationPath, requestBodySchema }: RequestBodyArgs) {
    super({ context })

    if (!requestBodySchema) {
      this.zodRequestBodyName = null

      return
    }

    const insertedRequestBody = context.insertNormalizedModel(ZodProjection, {
      schema: requestBodySchema,
      fallbackName: decapitalize(`${serviceName}RequestBody`),
      destinationPath
    })

    this.zodRequestBodyName = insertedRequestBody.identifier.name
  }

  override toString(): string {
    if (this.zodRequestBodyName === null) {
      return ''
    }

    return `  const requestBody = await c.req.json()
  const body = ${this.zodRequestBodyName}.parse(requestBody)
`
  }
}
