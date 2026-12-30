import { SnippetBase } from '@skmtc/core/SnippetBase'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { isEmpty } from '@skmtc/core/isEmpty'
import { handleKey, TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasObject } from '@skmtc/core/OasObject'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type {
  TypeSystemObjectProperties,
  TypeSystemRecord,
  TypeSystemValue
} from '@skmtc/core/TypeSystem'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { toValibotValue } from './Valibot.ts'
import { applyModifiers } from './applyModifiers.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotObjectProps = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class ValibotObject extends TsSnippet {
  type = 'object' as const
  recordProperties: Maybe<TypeSystemRecord>
  objectProperties: Maybe<TypeSystemObjectProperties>
  content: ValibotPlainObject | ValibotObjectWithRest | ValibotRecord
  modifiers: Modifiers
  /**
   * The properties `v.variant` can switch on (see `isVariantOption`). None
   * for a nullable object, which valibot does not type as an option. None
   * for one with a record beside its properties either: valibot takes its
   * `v.objectWithRest` form, but no fixture covers that option yet, so such
   * a union stays a `v.union`.
   */
  variantKeys: string[]

  constructor({
    context,
    generatorKey,
    destinationPath,
    objectSchema,
    modifiers
  }: ValibotObjectProps) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() })

    this.modifiers = modifiers

    const { properties, required } = objectSchema

    const hasProperties = !isEmpty(properties)

    const record: Maybe<ValibotRecord> = objectSchema
      .additionalProperties
      .map(schema => new ValibotRecord({ context, generatorKey, destinationPath, schema }))

    const entries = new ValibotObjectProperties({
      context,
      generatorKey,
      destinationPath,
      properties,
      required
    })

    this.recordProperties = record
    this.objectProperties = hasProperties ? new Present(entries) : nothing

    // With properties too, the record's value becomes the object's rest.
    this.content = record
      .map(record =>
        hasProperties ? new ValibotObjectWithRest({ context, entries, rest: record.value }) : record
      )
      .valueOrElse(() => new ValibotPlainObject({ context, entries }))

    this.variantKeys = record.isNothing() && !modifiers.nullable ? Object.keys(entries.properties) : []

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    return applyModifiers(`${this.content}`, this.modifiers)
  }
}

type ValibotObjectPropertiesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  properties: Record<string, OasSchema | OasRef<'schema'> | CustomValue>
  required: OasObject['required']
  generatorKey: GeneratorKey
}

/** The entries of an object: `{id: v.string()}`. */
class ValibotObjectProperties extends SnippetBase {
  properties: Record<string, TypeSystemValue>
  required: readonly string[]

  constructor({
    context,
    generatorKey,
    destinationPath,
    properties,
    required
  }: ValibotObjectPropertiesArgs) {
    super({ context, generatorKey })

    this.required = required

    this.properties = Object.fromEntries(
      Object.entries(properties).map(([key, property]) => {
        const value = toValibotValue({
          destinationPath,
          schema: property,
          required: required.includes(key),
          context
        })

        return [key, value]
      })
    )
  }

  override toString(): string {
    return `{${Object.entries(this.properties)
      // Quoted and escaped only when it is not an identifier: `'a-b'`, `'a\'b'`.
      .map(([key, value]) => `${handleKey(key)}: ${value}`)
      .join(', ')}}`
  }
}

type ValibotPlainObjectArgs = {
  context: GenerateContextType
  entries: ValibotObjectProperties
}

/** An object with only its named keys: `v.object({id: v.string()})`. */
class ValibotPlainObject extends SnippetBase {
  entries: ValibotObjectProperties

  constructor({ context, entries }: ValibotPlainObjectArgs) {
    super({ context })

    this.entries = entries
  }

  override toString(): string {
    return `v.object(${this.entries})`
  }
}

type ValibotObjectWithRestArgs = {
  context: GenerateContextType
  entries: ValibotObjectProperties
  /** The value of `additionalProperties`, which the keys not named in `entries` must match. */
  rest: TypeSystemValue
}

/**
 * An object with named keys and others: `v.objectWithRest({…}, v.string())`.
 *
 * `additionalProperties` covers only the keys `properties` does not name, as
 * `v.objectWithRest` does. `v.intersect` with `v.record` checked the record
 * against every key, so a typed record rejected the named ones.
 */
class ValibotObjectWithRest extends SnippetBase {
  entries: ValibotObjectProperties
  rest: TypeSystemValue

  constructor({ context, entries, rest }: ValibotObjectWithRestArgs) {
    super({ context })

    this.entries = entries
    this.rest = rest
  }

  override toString(): string {
    return `v.objectWithRest(${this.entries}, ${this.rest})`
  }
}

type ValibotRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

class ValibotRecord extends SnippetBase {
  value: TypeSystemValue

  constructor({ context, generatorKey, destinationPath, schema }: ValibotRecordArgs) {
    super({ context, generatorKey })

    this.value = toValibotValue({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `v.record(v.string(), ${this.value})`
  }
}
