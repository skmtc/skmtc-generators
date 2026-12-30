import { SnippetBase, isEmpty, nothing, type Maybe } from '@skmtc/core'
import { TsSnippet, handleKey } from '@skmtc/lang-typescript'
import type { GenerateContextType, OasRef, GeneratorKey, OasSchema, OasObject, CustomValue, TypeSystemObjectProperties, TypeSystemRecord, TypeSystemValue, Modifiers } from '@skmtc/core'
import { applyModifiers } from './applyModifiers.ts'
import { toTsValue } from './Ts.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TsObjectProps = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  value: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsObject extends TsSnippet {
  type = 'object' as const
  recordProperties: Maybe<TypeSystemRecord>
  objectProperties: Maybe<TypeSystemObjectProperties>
  modifiers: Modifiers

  constructor({
    context,
    generatorKey,
    destinationPath,
    value,
    modifiers
  }: TsObjectProps) {
    super({ context, generatorKey, stackTrail: value.stackTrail.clone() })

    this.modifiers = modifiers

    const { properties, required } = value

    const hasProperties = properties && !isEmpty(properties)

    this.recordProperties = value.additionalProperties.map(
      schema => new TsRecord({ context, generatorKey, destinationPath, schema })
    )

    this.objectProperties = hasProperties
      ? new TsObjectProperties({
          context,
          generatorKey,
          destinationPath,
          properties,
          required,
          modifiers
        })
      : nothing
  }

  override toString(): string {
    const { objectProperties, recordProperties } = this

    if (!objectProperties.isNothing() && !recordProperties.isNothing()) {
      return applyModifiers(`${objectProperties} | ${recordProperties}`, this.modifiers)
    }

    return applyModifiers(
      `${recordProperties.or(objectProperties).valueOr('Record<string, never>')}`,
      this.modifiers
    )
  }
}

type TsObjectPropertiesArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: WorkspacePath
  properties: Record<string, OasSchema | OasRef<'schema'> | CustomValue>
  required: OasObject['required']
  modifiers: Modifiers
}

export class TsObjectProperties extends SnippetBase {
  properties: Record<string, TypeSystemValue>
  required: readonly string[]

  constructor({
    context,
    generatorKey,
    destinationPath,
    properties,
    required = []
  }: TsObjectPropertiesArgs) {
    super({ context, generatorKey })

    this.required = required

    this.properties = Object.fromEntries(
      Object.entries(properties)
        // This clone types request values, as the project's gen-zod clone
        // checks them: a `readOnly` property is never sent, so it is left
        // out. gen-zod annotates a recursive schema `z.ZodType<Name>` with
        // this type, and the two must agree on which properties exist.
        .filter(([, property]) => !property.isReadOnly())
        .map(([key, property]) => {
        const value = toTsValue({
          destinationPath,
          schema: property,
          required: required.includes(key),
          context
        })

        return [handleKey(key), value]
      })
    )
  }

  override toString(): string {
    // `properties` has rendered keys and `required` the document's names.
    // From `required`, not from the value's modifiers: a `CustomValue` has none.
    const requiredKeys = this.required.map(handleKey)

    return `{${Object.entries(this.properties)
      .map(([key, value]) => `${key}${requiredKeys.includes(key) ? '' : '?'}: ${value}`)
      .join(', ')}}`
  }
}

type TsRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

class TsRecord extends SnippetBase {
  value: TypeSystemValue

  constructor({ context, generatorKey, destinationPath, schema }: TsRecordArgs) {
    super({ context, generatorKey })

    this.value = toTsValue({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `Record<string, ${this.value}>`
  }
}
