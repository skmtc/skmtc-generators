import type { GenerateContextType } from '@skmtc/core'
import { List, type ListLines, TsSnippet } from '@skmtc/lang-typescript'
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
 */
export class HonoApp extends TsSnippet {
  mounts: ListLines<Mount>

  constructor({ context }: HonoAppArgs) {
    super({ context })

    this.mounts = List.toLines([])

    this.register({
      imports: {
        hono: ['Hono'],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
      destinationPath: APP_PATH,
    })
  }

  mount({ routeName, routePath }: Omit<MountArgs, 'context'>): void {
    this.mounts.values.push(new Mount({ context: this.context, routeName, routePath }))
  }

  override toString(): string {
    return `new Hono<AppEnv>()
${this.mounts}`
  }
}
