import type { GenerateContextType, OasRef, OasSchema } from '@skmtc/core'
import { ZodProjection } from '@skmtc/gen-zod'
import { TsSnippet } from '@skmtc/lang-typescript'
import { JsonMember } from './JsonMember.ts'

type JsonCaseArgs = {
  context: GenerateContextType
  destinationPath: string
  status: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the schema when the document gives it none. */
  fallbackName: string
}

/**
 * A response with a JSON body. What is served is the handler's body parsed
 * with the schema of that status, so a key the document does not declare
 * does not leave the server, and a body the document does not allow throws
 * a `ZodError` that reaches `app.onError`.
 */
export class JsonCase extends TsSnippet {
  status: string
  schemaName: string
  member: JsonMember

  constructor({ context, destinationPath, status, schema, fallbackName }: JsonCaseArgs) {
    super({ context })

    this.status = status

    this.schemaName = context.insertNormalizedModel(ZodProjection, {
      schema,
      fallbackName,
      destinationPath,
    }).identifier.name

    this.member = new JsonMember({
      context,
      destinationPath,
      status,
      schemaName: this.schemaName,
    })
  }

  override toString(): string {
    return `case ${this.status}:
        return c.json(${this.schemaName}.parse(result.body), ${this.status})`
  }
}
