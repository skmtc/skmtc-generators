import type { GenerateContextType } from '@skmtc/core/generate'
import { List, TsSnippet } from '@skmtc/lang-typescript'

type OtherStatusArgs = {
  context: GenerateContextType
  destinationPath: string
  /** Hono's type for the statuses this response can have. */
  statusType: 'ContentfulStatusCode' | 'StatusCode'
  /** The statuses the operation names. Each has a member of its own. */
  named: string[]
}

/**
 * `Exclude<ContentfulStatusCode, 200 | 404>`: the status of a `default`
 * response, which is any status the operation does not name. The named ones
 * are left out, so a handler that returns `200` has to return the body of
 * `200`, and TypeScript can tell the members of the result apart.
 */
export class OtherStatus extends TsSnippet {
  statusType: string
  named: List<string[], ' | '>

  constructor({ context, destinationPath, statusType, named }: OtherStatusArgs) {
    super({ context })

    this.statusType = statusType
    this.named = new List(named, { separator: ' | ' })

    this.register({
      imports: { 'hono/utils/http-status': [{ name: statusType, type: 'type' }] },
      destinationPath,
    })
  }

  override toString(): string {
    return `Exclude<${this.statusType}, ${this.named}>`
  }
}
