import type { GenerateContextType, OasOperation, Stringable } from '@skmtc/core'
import { List, type ListLines, TsSnippet } from '@skmtc/lang-typescript'
import { toHandlerName, toHandlersPath } from './base.ts'

type RouteActionArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: string
  /** The parts of the request the handler gets, after `context`. */
  arguments: Stringable[]
  /** One case for each status the handler may answer with. */
  cases: Stringable[]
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
  arguments: List<Stringable[], ', '>
  cases: ListLines<Stringable>

  constructor({ context, operation, destinationPath, arguments: inputs, cases }: RouteActionArgs) {
    super({ context })

    this.handlerName = toHandlerName(operation)
    this.arguments = new List(inputs, { separator: ', ' })
    this.cases = List.toLines(cases)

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
    }`
  }
}
