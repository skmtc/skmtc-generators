import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { List } from '@skmtc/core/List'
import { DEPS_PATH, HonoAppBase } from './base.ts'

/**
 * The whole server: `export const app = new Hono<AppEnv>().route('/', …)`,
 * with one mount for each operation. Each route keeps its full path, so
 * every one mounts at the root.
 *
 * It is the Index of the generator: the entry inserts the route of each
 * operation into it, and the file of the app imports each route.
 *
 * The mounts are chained, so the app carries the type of every route, and
 * `hc<typeof app>` (Hono's RPC client) reads it.
 *
 * Hono answers with the first route that matches, and OpenAPI says a path
 * with a literal segment matches before one with a parameter there. So the
 * mounts are sorted: `/users/me` comes before `/users/{id}`.
 */
export class HonoApp extends HonoAppBase {
  constructor(args: IndexConstructorArgs) {
    super(args)

    this.register({
      imports: {
        hono: ['Hono'],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
    })
  }

  override toString(): string {
    const mounts = this.definitions
      .map(({ value }) => value)
      .toSorted((a, b) => a.order < b.order ? -1 : Number(a.order > b.order))
      .map((route) => `  .route('/', ${route.settings.identifier.name})`)

    // The list is made here because its order is that of all the routes, and
    // they arrive after the constructor.
    // deno-lint-ignore skmtc/tostring-purity
    const lines = new List(mounts, '\n')

    return `new Hono<AppEnv>()
${lines}`
  }
}
