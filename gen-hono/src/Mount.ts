import type { GenerateContextType } from '@skmtc/core'
import { TsSnippet } from '@skmtc/lang-typescript'
import { APP_PATH } from './base.ts'

export type MountArgs = {
  context: GenerateContextType
  /** The Hono instance of one operation. */
  routeName: string
  /** The file that exports it. */
  routePath: string
}

/** `.route('/', getApiUsersIdRoute)`: the route of one operation, mounted in the app. */
export class Mount extends TsSnippet {
  routeName: string

  constructor({ context, routeName, routePath }: MountArgs) {
    super({ context })

    this.routeName = routeName

    this.register({
      imports: { [routePath]: [routeName] },
      destinationPath: APP_PATH,
    })
  }

  override toString(): string {
    return `  .route('/', ${this.routeName})`
  }
}
