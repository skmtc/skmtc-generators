import type { OasParameter } from '@skmtc/core/OasParameter'
import type { GenerateContextType } from '@skmtc/core/generate'
import { handlePropertyName, toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { HEADER_ARGS, LIB_REQUEST, PATH_ARGS, QUERY_ARGS, toArgsProperty } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link RequestValue}. */
type RequestValueArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  parameter: OasParameter
}

/**
 * One parameter with its value, encoded by the base file's function for
 * where the parameter goes: `segment('account_id', args.path.account_id)` in
 * the path, `exploded('page', args.query.page)` in the query, and
 * `header('If-Match', args.headers['If-Match'])`.
 */
export class RequestValue extends TsSnippet {
  name: string
  /** A query parameter is `a=1&a=2` (`exploded`), or `a=1,2` (`joined`) when the document sets `explode: false`. */
  encoder: 'segment' | 'exploded' | 'joined' | 'header'
  /** The property of `args` that holds the value, as the generated code reads it: `args.query`. */
  group: string

  constructor({ context, destinationPath, parameter }: RequestValueArgs) {
    super({ context })

    const [encoder, group] = match(parameter)
      .returnType<[RequestValue['encoder'], string]>()
      .with({ location: 'path' }, () => ['segment', PATH_ARGS])
      .with({ location: 'header' }, () => ['header', HEADER_ARGS])
      // OpenAPI: a query parameter has the `form` style, which explodes unless the document says otherwise.
      .with({ explode: false }, () => ['joined', QUERY_ARGS])
      .otherwise(() => ['exploded', QUERY_ARGS])

    this.name = parameter.name
    this.encoder = encoder
    this.group = toArgsProperty(group)

    this.register({ imports: { [LIB_REQUEST]: [this.encoder] }, destinationPath })
  }

  override toString(): string {
    return `${this.encoder}(${toStringLiteral(this.name)}, ${handlePropertyName(this.name, this.group)})`
  }
}
