import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { APP_PATH } from './base.ts'

export type MountArgs = {
  context: GenerateContextType
  /** The Hono instance of one operation. */
  routeName: string
  /** The file that exports it. */
  routePath: string
  /** The path of the operation, as the document writes it. */
  path: string
}

/** `.route('/', getApiUsersIdRoute)`: the route of one operation, mounted in the app. */
export class Mount extends TsSnippet {
  routeName: string
  /**
   * Where the mount sorts among the others: the path, with each parameter
   * after every literal. See `HonoApp`.
   */
  order: string

  constructor({ context, routeName, routePath, path }: MountArgs) {
    super({ context })

    this.routeName = routeName
    this.order = path.replaceAll(/\{[^}]*\}/g, '\uffff')

    this.register({
      imports: { [routePath]: [routeName] },
      destinationPath: APP_PATH,
    })
  }

  override toString(): string {
    return `  .route('/', ${this.routeName})`
  }
}
