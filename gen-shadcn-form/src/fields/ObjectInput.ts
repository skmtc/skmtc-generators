import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { schemaToField, getLabel } from '../schemaToField.ts'
import type { OpenModels } from '../openModels.ts'
import invariant from 'tiny-invariant'
import { FormLabel } from '../FormLabel.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ObjectInputArgs = {
  schema: OasSchema
  context: GenerateContextType
  name: string
  label: Maybe<string>
  destinationPath: WorkspacePath
  isRequired: boolean
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
}

export class ObjectInput extends TsSnippet {
  name: string
  /** The heading. `nothing` when the schema has no `x-label`. */
  label: Maybe<FormLabel>
  fields: List

  constructor({
    context,
    name: parentName,
    label,
    destinationPath,
    schema: schema,
    topLevelSchema,
    openModels
  }: ObjectInputArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    invariant(schema.type === 'object', 'ObjectInput: Expected object schema')

    this.name = parentName

    this.label = label.map(text =>
      text === '' ? nothing : new FormLabel({ context, label: text, destinationPath })
    )

    this.fields = new List(Object.entries(schema.properties).map(([name, propertySchema]) => {
      return schemaToField({
        context,
        name: `${parentName}.${name}`,
        propertyName: name,
        schema: propertySchema,
        destinationPath,
        skipLabel: false,
        label: getLabel({ schema: propertySchema, name }),
        isRequired: schema.required.includes(name),
        topLevelSchema,
        openModels
      })
    }), '\n')
  }

  override toString() {
    return `${this.label}
  ${this.fields}
`
  }
}
