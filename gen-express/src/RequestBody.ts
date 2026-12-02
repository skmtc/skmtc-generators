import { decapitalize } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import { TsSnippet } from '@skmtc/lang-typescript'
import { ValibotProjection } from '@skmtc/gen-valibot'

type RequestBodyArgs = {
  context: GenerateContextType
  serviceName: string
  destinationPath: string
  requestBodySchema: OasSchema | OasRef<'schema'> | undefined
}

export class RequestBody extends TsSnippet {
  valibotRequestBodyName: string | null

  constructor({ context, serviceName, destinationPath, requestBodySchema }: RequestBodyArgs) {
    super({ context })

    if (!requestBodySchema) {
      this.valibotRequestBodyName = null
      return
    }

    const insertedRequestBody = context.insertNormalizedModel(ValibotProjection, {
      schema: requestBodySchema,
      fallbackName: decapitalize(`${serviceName}RequestBody`),
      destinationPath
    })

    this.valibotRequestBodyName = insertedRequestBody.identifier.name

    // Register valibot import
    this.register({
      imports: {
        valibot: [{ '*': 'v' }]
      },
      destinationPath
    })
  }

  override toString(): string {
    if (this.valibotRequestBodyName === null) {
      return ''
    }

    return `const body = v.parse(${this.valibotRequestBodyName}, req.body)`
  }
}
