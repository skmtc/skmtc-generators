import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { DEPS_PATH } from './base.ts'
import type { ValidationTarget } from './RouteInputs.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValidatorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  target: ValidationTarget
  schemaName: string
}

/**
 * `zValidator('query', getApiUsersQuery, invalid)`: the middleware that checks
 * one part of the request. The hand-written `invalid` says what a refused
 * request answers with.
 */
export class Validator extends TsSnippet {
  target: ValidationTarget
  schemaName: string

  constructor({ context, destinationPath, target, schemaName }: ValidatorArgs) {
    super({ context })

    this.target = target
    this.schemaName = schemaName

    this.register({
      imports: {
        '@hono/zod-validator': ['zValidator'],
        [DEPS_PATH]: ['invalid'],
      },
      destinationPath,
    })
  }

  override toString(): string {
    return `zValidator('${this.target}', ${this.schemaName}, invalid)`
  }
}
