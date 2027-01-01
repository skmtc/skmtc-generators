import type { OasParameter } from '@skmtc/core/OasParameter'
import type { GenerateContextType } from '@skmtc/core/generate'
import { handlePropertyName, toPathTemplate, TsSnippet } from '@skmtc/lang-typescript'
import { PATH_ARGS, toArgsProperty } from './base.ts'
import { RequestValue } from './RequestValue.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link RequestPath}. */
type RequestPathArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The operation's path, as the document writes it: `/accounts/{account_id}/d1/database`. */
  path: string
  /** The operation's path parameters. */
  parameters: OasParameter[]
}

/** `` `/accounts/${segment('account_id', args.path.account_id)}/d1/database` ``: the path, with each value encoded. */
export class RequestPath extends TsSnippet {
  path: string
  values: RequestValue[]

  constructor({ context, destinationPath, path, parameters }: RequestPathArgs) {
    super({ context })

    this.path = path
    this.values = parameters.map((parameter) => new RequestValue({ context, destinationPath, parameter }))
  }

  override toString(): string {
    const holder = toArgsProperty(PATH_ARGS)
    // `toPathTemplate` writes each value as `${args.path.<name>}`. It has no way to wrap a value, so each one is replaced.
    const template = this.values.reduce(
      (text, value) => text.replaceAll(`\${${handlePropertyName(value.name, holder)}}`, `\${${value}}`),
      toPathTemplate(this.path, holder),
    )

    return `\`${template}\``
  }
}
