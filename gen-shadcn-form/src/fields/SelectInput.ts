import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { List } from '@skmtc/core/List'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { LabelProp } from './LabelProp.ts'

type SelectInputArgs = {
  context: GenerateContextType
  name: string
  label: Maybe<string>
  skipLabel?: boolean
  destinationPath: WorkspacePath
  enums: string[]
  /** The originating property schema node — for fine-grained attribution. */
  schema: OasSchema | OasRef<'schema'>
}

export class SelectInput extends TsSnippet {
  name: string
  label: Maybe<LabelProp>
  options: List<string>
  constructor({
    context,
    name,
    label,
    destinationPath,
    skipLabel,
    enums,
    schema
  }: SelectInputArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    this.name = name
    this.label = skipLabel
      ? nothing
      : label.or(new Present(name)).map(text => new LabelProp({ context, label: text }))
    this.options = new List(
      enums.map(enumValue => {
        return `<SelectItem value="${enumValue}">${enumValue}</SelectItem>`
      }),
      '\n'
    )

    this.register({
      imports: {
        '@/components/fields/select-field': ['SelectField'],
        '@/components/ui/select': ['SelectItem']
      },
      destinationPath
    })
  }

  override toString() {
    return `<SelectField       ${
      this.name ? `lens={lens.focus(\`${this.name}\`).defined()}` : 'lens={lens}'
    } ${this.label}>
    ${this.options}
    </SelectField>`
  }
}
