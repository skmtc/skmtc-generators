import { SnippetBase } from '@skmtc/core/SnippetBase'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { isEmpty } from '@skmtc/core/isEmpty'
import { TsSnippet, handleKey } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasObject } from '@skmtc/core/OasObject'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type {
  TypeSystemObjectProperties,
  TypeSystemRecord,
  TypeSystemValue
} from '@skmtc/core/TypeSystem'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { applyModifiers } from './applyModifiers.ts'
import { toTsValue } from './Ts.ts'
import { TsUnknown } from './TsUnknown.ts'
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
  /** The object literal: `nothing` for an object that allows no key. */
  content: Maybe<TsObjectProperties | TsRecord>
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

    const propertyValues = hasProperties
      ? toPropertyValues({ context, destinationPath, properties, required })
      : {}

    // The record builds the object's one index signature, which takes in
    // the type of each named property beside it.
    const record: Maybe<TsRecord> = value.additionalProperties.map(
      schema =>
        new TsRecord({
          context,
          generatorKey,
          destinationPath,
          schema,
          propertyValues: Object.values(propertyValues)
        })
    )

    // With named properties too, the record goes into the same object
    // literal as its index signature.
    const named: Maybe<TsObjectProperties> = hasProperties
      ? new TsObjectProperties({
          context,
          generatorKey,
          properties: propertyValues,
          required,
          indexSignature: record.map(({ indexSignature }) => indexSignature)
        })
      : nothing

    this.recordProperties = record
    this.objectProperties = named
    this.content = named.or(record)
  }

  override toString(): string {
    return applyModifiers(`${this.content.valueOr('Record<string, never>')}`, this.modifiers)
  }
}

type ToPropertyValuesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  properties: Record<string, OasSchema | OasRef<'schema'> | CustomValue>
  required: OasObject['required']
}

/** Each property's value, keyed by its rendered key. */
const toPropertyValues = ({
  context,
  destinationPath,
  properties,
  required = []
}: ToPropertyValuesArgs): Record<string, TypeSystemValue> =>
  Object.fromEntries(
    Object.entries(properties).map(([key, property]) => {
      const value = toTsValue({
        destinationPath,
        schema: property,
        required: required.includes(key),
        context
      })

      return [handleKey(key), value]
    })
  )

type TsObjectPropertiesArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  properties: Record<string, TypeSystemValue>
  required: OasObject['required']
  indexSignature: Maybe<TsIndexSignature>
}

class TsObjectProperties extends SnippetBase {
  properties: Record<string, TypeSystemValue>
  required: readonly string[]
  /** One entry for each property, then the index signature. */
  entries: List<TsObjectEntry | TsIndexSignature>

  constructor({ context, generatorKey, properties, required, indexSignature }: TsObjectPropertiesArgs) {
    super({ context, generatorKey })

    this.required = required
    this.properties = properties

    // `properties` has rendered keys and `required` the document's names.
    const requiredKeys = required.map(handleKey)

    this.entries = new List<TsObjectEntry | TsIndexSignature>([
      ...Object.entries(properties).map(
        ([key, value]) => new TsObjectEntry({ context, key, value, required: requiredKeys.includes(key) })
      ),
      indexSignature
    ])
  }

  override toString(): string {
    return `{${this.entries}}`
  }
}

type TsObjectEntryArgs = {
  context: GenerateContextType
  /** The key as it renders. */
  key: string
  value: TypeSystemValue
  /** Whether the object's `required` names the property. */
  required: boolean
}

/** One property of an object literal: `name?: string`. */
class TsObjectEntry extends SnippetBase {
  key: string
  value: TypeSystemValue
  optional: boolean

  constructor({ context, key, value, required }: TsObjectEntryArgs) {
    super({ context })

    this.key = key
    this.value = value
    // From `required`, not from the value's modifiers: a `CustomValue` has none.
    this.optional = !required
  }

  override toString(): string {
    return `${this.key}${this.optional ? '?' : ''}: ${this.value}`
  }
}

type TsRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
  /** The values of the named properties beside the record; none for a record alone. */
  propertyValues: TypeSystemValue[]
}

class TsRecord extends SnippetBase {
  value: TypeSystemValue
  indexSignature: TsIndexSignature

  constructor({ context, generatorKey, destinationPath, schema, propertyValues }: TsRecordArgs) {
    super({ context, generatorKey })

    this.value = toTsValue({ destinationPath, schema, required: true, context })

    this.indexSignature = new TsIndexSignature({
      context,
      generatorKey,
      value: this.value,
      propertyValues
    })
  }

  // A record alone renders here. Beside named properties, TsObjectProperties
  // renders this record's index signature inside its own literal.
  // An index signature, not `Record<string, …>`: TypeScript expands the
  // alias eagerly, so a model that holds itself in a record
  // (`type Bag = Record<string, Bag>`) fails with TS2456.
  override toString(): string {
    return `{${this.indexSignature}}`
  }
}

type TsIndexSignatureArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  value: TypeSystemValue
  propertyValues: TypeSystemValue[]
}

class TsIndexSignature extends SnippetBase {
  valueTypes: TypeSystemValue[]

  constructor({ context, generatorKey, value, propertyValues }: TsIndexSignatureArgs) {
    super({ context, generatorKey })

    // The value type takes in the type of each named property beside it:
    // TypeScript rejects a property that the index type does not accept
    // (TS2411), so `{id: string, [key: string]: number}` does not compile.
    // `unknown` already accepts every property.
    // A type can repeat (`number | string | string`): a repeat is valid and
    // means the same type, and removing it would mean rendering each member
    // to compare them before render.
    this.valueTypes = value instanceof TsUnknown ? [value] : [value, ...propertyValues]
  }

  override toString(): string {
    const valueType = this.valueTypes.map(valueType => `${valueType}`).join(' | ')

    return `[key: string]: ${valueType}`
  }
}
