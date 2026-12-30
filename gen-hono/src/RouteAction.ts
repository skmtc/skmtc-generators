import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { toHandlersPath } from './base.ts'
import { EmptyCase } from './EmptyCase.ts'
import { EmptyFallback } from './EmptyFallback.ts'
import { JsonCase } from './JsonCase.ts'
import { JsonFallback } from './JsonFallback.ts'
import { RawCase } from './RawCase.ts'
import type { RouteInputs } from './RouteInputs.ts'
import type { RouteFallback } from './RouteFallback.ts'
import type { RouteResponses } from './RouteResponses.ts'
import { StreamArgument } from './StreamArgument.ts'
import { ValidatedArgument } from './ValidatedArgument.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RouteActionArgs = {
  context: GenerateContextType
  operation: OasOperation
  /** The hand-written handler of the operation in the run. */
  handlerName: string
  destinationPath: WorkspacePath
  inputs: RouteInputs
  responses: RouteResponses
  fallback: RouteFallback
}

/**
 * The last handler of a route. It calls the hand-written handler of the
 * operation with the checked request, and serves the response of the status
 * the handler returns.
 *
 * The `switch` has a case for each member of the handler's result type, so
 * every path returns, and Hono's RPC client reads the body of each status
 * from it.
 */
export class RouteAction extends TsSnippet {
  handlerName: string
  arguments: List<ValidatedArgument | StreamArgument>
  cases: List<JsonCase | RawCase | EmptyCase>
  /** The `default` response, served after the `switch`. */
  fallback: Maybe<JsonFallback | EmptyFallback>

  constructor(
    { context, operation, handlerName, destinationPath, inputs, responses, fallback }:
      RouteActionArgs,
  ) {
    super({ context })

    this.handlerName = handlerName

    this.arguments = new List(
      [
        ...inputs.validated.map(({ key, target }) =>
          new ValidatedArgument({ context, key, target })
        ),
        inputs.streamed ? new StreamArgument({ context }) : nothing,
      ],
    )

    this.cases = new List([
      ...responses.json.map(({ status, schemaName }) =>
        new JsonCase({ context, status, schemaName })
      ),
      ...responses.raw.map(({ status, contentType }) =>
        new RawCase({ context, status, contentType })
      ),
      ...responses.empty.map(({ status }) => new EmptyCase({ context, status })),
    ], '\n')

    this.fallback = fallback.json
      .map(({ schemaName }) => new JsonFallback({ context, schemaName }))
      .or(fallback.empty.map(() => new EmptyFallback({ context })))

    this.register({
      imports: { [toHandlersPath(operation)]: [this.handlerName] },
      destinationPath,
    })
  }

  override toString(): string {
    return `async (c) => {
      const result = await ${this.handlerName}({ context: c, ${this.arguments} })

      switch (result.status) {
        ${this.cases}
      }

      ${this.fallback}
    }`
  }
}
