import type { GenerateContextType } from '@skmtc/core/generate'
import { List, TsSnippet } from '@skmtc/lang-typescript'
import { APP_PATH, DEPS_PATH } from './base.ts'
import { Mount, type MountArgs } from './Mount.ts'

type HonoAppArgs = {
  context: GenerateContextType
}

/**
 * The whole server: `export const app = new Hono<AppEnv>().route('/', …)`,
 * with one mount for each operation. Each route keeps its full path, so
 * every one mounts at the root.
 *
 * The mounts are chained, so the app carries the type of every route, and
 * `hc<typeof app>` (Hono's RPC client) reads it.
 *
 * Hono answers with the first route that matches, and OpenAPI says a path
 * with a literal segment matches before one with a parameter there. So the
 * mounts are sorted: `/users/me` comes before `/users/{id}`.
 */
export class HonoApp extends TsSnippet {
  mounts: Mount[]

  constructor({ context }: HonoAppArgs) {
    super({ context })

    this.mounts = []

    this.register({
      imports: {
        hono: ['Hono'],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
      destinationPath: APP_PATH,
    })
  }

  mount({ routeName, routePath, path }: Omit<MountArgs, 'context'>): void {
    this.mounts.push(new Mount({ context: this.context, routeName, routePath, path }))
  }

  override toString(): string {
    const sorted = this.mounts.toSorted((a, b) =>
      a.order < b.order ? -1 : Number(a.order > b.order)
    )

    return `new Hono<AppEnv>()
${List.toLines(sorted)}`
  }
}
