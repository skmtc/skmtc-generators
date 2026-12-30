import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { ModuleExport } from '@skmtc/core/ModuleExport'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { StringInput } from './fields/StringInput.ts'
import { CustomInput } from './fields/CustomInput.ts'
import { Table } from './fields/Table.ts'
import { ObjectInput } from './fields/ObjectInput.ts'
import { SelectInput } from './fields/SelectInput.ts'
import { NumberInput } from './fields/NumberInput.ts'
import { IntegerInput } from './fields/IntegerInput.ts'
import { CheckboxInput } from './fields/CheckboxInput.ts'
import { openModel, repeatsModel, type OpenModels } from './openModels.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SchemaToFieldArgs = {
  /** The place of the field in the form data: `delivery.address`. */
  name: string
  /** The property that holds the field: `address`. It labels a table with no `x-label`. */
  propertyName: string
  label: Maybe<string>
  skipLabel?: boolean
  isRequired: boolean
  schema: OasRef<'schema'> | OasSchema | CustomValue
  context: GenerateContextType
  destinationPath: WorkspacePath
  topLevelSchema: OasSchema | OasRef<'schema'>
  openModels: OpenModels
  /** Consumer-assigned input component for this field (the `input` enrichment).
   *  When present it wins over schema-type routing — the field renders the named
   *  component, type-matched in the hub to accept the field's `lens`. */
  input?: ModuleExport
}

// deno-lint-ignore skmtc/complexity -- predates the rule (lint-plugin 0.1.3); split it in its own change
export const schemaToField = ({
  isRequired,
  schema,
  context,
  destinationPath,
  name,
  propertyName,
  label,
  skipLabel,
  topLevelSchema,
  openModels,
  input
}: SchemaToFieldArgs): Maybe<Stringable> => {
  // A consumer-assigned input component overrides schema-type routing entirely:
  // render it directly (only `lens` is emitted — the prop the hub matcher
  // verified). Checked first so it applies regardless of the field's shape.
  if (input) {
    return new Present(
      new CustomInput({
        context,
        name,
        destinationPath,
        input,
        schema: schema.type === 'custom' ? undefined : schema
      })
    )
  }

  // A model inside itself has no end, and no default field would work for it
  // (#122). After `input`, which is how a consumer gives a top-level field for it.
  if (repeatsModel({ schema, openModels })) {
    return nothing
  }

  // OpenAPI refs cannot have extensions and as a workaround
  // it represents them as a single member intersection.
  // To handle this edge case we call adjust the arguments
  // by taking the schema from the intersection member and label
  // from the intersection itself. Then we call schemaToField
  // recursively with the adjusted arguments.
  if ('members' in schema && schema.members.length === 1) {
    return schemaToField({
      schema: schema.members[0],
      isRequired,
      context,
      destinationPath,
      name,
      propertyName,
      skipLabel,
      label: getLabel({ schema, name }),
      topLevelSchema,
      openModels
    })
  }

  // If schema is a reference
  if (schema.isRef()) {
    // we look up its value and call schemaToField recursively
    // to handle the resolved schema

    return schemaToField({
      schema: schema.resolve(),
      isRequired,
      context,
      destinationPath,
      name,
      propertyName,
      skipLabel,
      label: label.or(getLabel({ schema, name })),
      topLevelSchema,
      openModels: openModel({ schema, openModels })
    })
  }

  if (schema.type === 'object') {
    return new Present(
      new ObjectInput({
        context,
        schema: schema,
        name,
        label: label.or(getLabel({ schema, name })),
        destinationPath,
        isRequired,
        topLevelSchema,
        openModels
      })
    )
  }

  if (schema.type === 'array') {
    return new Present(
      new Table({
        context,
        schema: schema.items,
        name,
        propertyName,
        label: label.or(getLabel({ schema, name })),
        destinationPath,
        isRequired,
        topLevelSchema,
        openModels
      })
    )
  }

  if (schema.type === 'number') {
    return new Present(
      new NumberInput({
        context,
        name,
        label: label.or(getLabel({ schema, name })),
        destinationPath,
        skipLabel,
        schema
      })
    )
  }

  if (schema.type === 'integer') {
    return new Present(
      new IntegerInput({
        context,
        name,
        label: label.or(getLabel({ schema, name })),
        destinationPath,
        skipLabel,
        schema
      })
    )
  }

  if (schema.type === 'boolean') {
    return new Present(
      new CheckboxInput({
        context,
        name,
        label: label.or(getLabel({ schema, name })),
        destinationPath,
        skipLabel,
        schema
      })
    )
  }

  if (schema.type === 'string') {
    // An `enum` with no value has no option to show, so it gets the text
    // input, as a string with no `enum` does.
    const values: (string | null)[] = schema.enums.valueOr([])

    if (values.length > 0) {
      const enums = values.flatMap(item => (typeof item === 'string' ? [item] : []))

      return new Present(
        new SelectInput({
          context,
          name,
          label: label.or(getLabel({ schema, name })),
          destinationPath,
          skipLabel,
          enums,
          schema
        })
      )
    }
  }

  // `schema` may still be a CustomValue here (type 'custom'), which has no
  // schema-document location — pass it only when it's a real schema node.
  return new Present(
    new StringInput({
      context,
      name,
      label,
      destinationPath,
      skipLabel,
      schema: schema.type === 'custom' ? undefined : schema
    })
  )
}

type GetLabelArgs = {
  schema: OasRef<'schema'> | OasSchema | CustomValue
  name: string
}

export const getLabel = ({ schema, name }: GetLabelArgs): Maybe<string> => {
  if (schema.type === 'custom') {
    return new Present(name)
  }

  const label = schema.resolve().extensionFields['x-label']

  return typeof label === 'string' ? new Present(label) : nothing
}
