import type { GenerateContextType } from '@skmtc/core/generate'
import type { Method } from '@skmtc/core/Method'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { toPathTemplate, TsSnippet } from '@skmtc/lang-typescript'
import { BodyStep } from './BodyStep.ts'
import { HeadersStep } from './HeadersStep.ts'
import { PipeCall } from './PipeCall.ts'
import { UrlParamsStep } from './UrlParamsStep.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type EffectRequestArgs = {
  context: GenerateContextType
  operation: OasOperation
  destinationPath: WorkspacePath
  /** Whether the function takes `params` at all — what the path is interpolated from. */
  hasParams: boolean
  /** The name of the body's Effect schema. `nothing` when the operation takes no body. */
  bodyName: Maybe<string>
}

/**
 * `const request = HttpClientRequest.<method>(<url>).pipe(<steps>);` — the
 * request, built from `params` and `body`. Query and header steps are
 * present only when the operation declares them; a body step is what
 * turns the build into an Effect, so only then is it `yield*`ed.
 */
export class EffectRequest extends TsSnippet {
  method: Method
  /** A template literal over `params` when the path has parameters, a string literal otherwise. */
  url: string
  /** The call that applies the steps. `nothing` when the request has none. */
  pipe: Maybe<PipeCall>
  yields: boolean

  constructor(
    { context, operation, destinationPath, hasParams, bodyName }:
      EffectRequestArgs,
  ) {
    super({ context })

    const { method, path } = operation

    this.method = method
    this.url = hasParams
      ? `\`${toPathTemplate(path, 'params')}\``
      : JSON.stringify(path)

    const query = operation.toParams(['query']).map((param) => param.name)
    const headers = operation.toParams(['header']).map((param) => param.name)

    const steps = new List<UrlParamsStep | HeadersStep | BodyStep>(
      [
        query.length === 0
          ? nothing
          : new UrlParamsStep({ context, names: query }),
        headers.length === 0
          ? nothing
          : new HeadersStep({ context, names: headers }),
        bodyName.map((schemaName) => new BodyStep({ context, schemaName })),
      ],
      ',\n      ',
    )

    this.pipe = Group.from(steps, '(\n      ', ',\n    )')
      .map((group) => new PipeCall({ context, steps: group }))

    this.yields = !bodyName.isNothing()

    this.register({
      imports: { 'effect/http': ['HttpClientRequest'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `const request = ${
      this.yields ? 'yield* ' : ''
    }HttpClientRequest.${this.method}(${this.url})${this.pipe};`
  }
}
