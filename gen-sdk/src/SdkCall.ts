import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ZodProjection } from '@skmtc/gen-zod'
import { TsSnippet } from '@skmtc/lang-typescript'
import { ARGS, LIB_REQUEST, SdkCallBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { SdkRequest } from './SdkRequest.ts'

/**
 * The function that sends one operation's request and reads its response.
 * The request is the operation's request function, built with the client's
 * base URL and credentials. A status that is not 2xx, and a response its
 * schema refuses, each throw.
 */
export class SdkCall extends SdkCallBase {
  /** `client: ApiClient`, and `args` with its type when the request function takes it. */
  parameters: List<Stringable>
  /** `args`, as it is passed on to the request function. `nothing` when that function takes none. */
  passed: Maybe<string>
  /** The operation's request function. */
  requestName: string
  /** How the response is read: with its schema, or only its status when the document gives it no schema. */
  response: ResponseRead | ResponseStatus

  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context, operation, settings })

    const destinationPath = settings.exportPath
    const request = this.insert({ projection: SdkRequest, operation, variant: settings.variant })
    const { args } = request.toValue()

    this.register({ imports: { [LIB_REQUEST]: [{ name: 'ApiClient', type: 'type' }] } })

    this.parameters = new List<Stringable>(['client: ApiClient', args])
    this.passed = args.map(() => ARGS)
    this.requestName = request.toName()
    // The parser makes the schema of a response a model, so it has a name and a file of its own.
    this.response = operation.toSuccessSchema()
      .map((ref) => this.insert({ projection: ZodProjection, ref }).toName())
      .map((schema): ResponseRead | ResponseStatus => new ResponseRead({ context, destinationPath, schema }))
      .valueOrElse(() => new ResponseStatus({ context, destinationPath }))

    this.register({ imports: { [LIB_REQUEST]: ['buildRequest', 'sendRequest'] } })
  }

  override toString(): string {
    return `async (${this.parameters}) => {
  const response = await sendRequest(buildRequest(client, ${this.requestName}(${this.passed})))

  ${this.response}
}`
  }
}

/** Arguments for {@link ResponseRead}. */
type ResponseReadArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The name of the gen-zod schema of the response. */
  schema: string
}

/** `return database.parse(await readJson(response))`: the response, checked with its schema. */
class ResponseRead extends TsSnippet {
  schema: string

  constructor({ context, destinationPath, schema }: ResponseReadArgs) {
    super({ context })

    this.schema = schema

    this.register({ imports: { [LIB_REQUEST]: ['readJson'] }, destinationPath })
  }

  override toString(): string {
    return `return ${this.schema}.parse(await readJson(response))`
  }
}

/** Arguments for {@link ResponseStatus}. */
type ResponseStatusArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
}

/** `await readNothing(response)`: a response with no schema. Only its status is checked. */
class ResponseStatus extends TsSnippet {
  constructor({ context, destinationPath }: ResponseStatusArgs) {
    super({ context })

    this.register({ imports: { [LIB_REQUEST]: ['readNothing'] }, destinationPath })
  }

  override toString(): string {
    return 'await readNothing(response)'
  }
}
