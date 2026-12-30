import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { LabelProp } from './LabelProp.ts'

type IntegerInputArgs = {
  context: GenerateContextType
  name: string
  label: Maybe<string>
  skipLabel?: boolean
  destinationPath: WorkspacePath
  /** The originating property schema node — for fine-grained attribution. */
  schema: OasSchema | OasRef<'schema'>
}

export class IntegerInput extends TsSnippet {
  name: string
  label: Maybe<LabelProp>

  constructor(
    { context, name, label, destinationPath, skipLabel, schema }: IntegerInputArgs
  ) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    this.name = name
    this.label = skipLabel
      ? nothing
      : label.or(new Present(name)).map(text => new LabelProp({ context, label: text }))

    this.register({
      imports: { '@/components/fields/integer-field': ['IntegerField'] },
      destinationPath
    })
  }

  override toString() {
    return `<IntegerField
      ${this.name ? `lens={lens.focus(\`${this.name}\`).defined()}` : 'lens={lens}'}
      ${this.label}
    />`
  }
}
