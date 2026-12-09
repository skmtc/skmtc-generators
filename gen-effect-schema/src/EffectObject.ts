import { isEmpty } from '@skmtc/core/isEmpty'
import {
  handleKey,
  toAnyStringExceptPattern,
  toRegExpLiteral,
  TsSnippet,
} from '@skmtc/lang-typescript'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toEffectValueImpl } from './Effect.ts'
import {
  applyModifiers,
  type EffectModifiers,
  libImports,
} from './modifiers.ts'
import { EffectUnknown } from './EffectScalars.ts'
import { LIB, LIB_MODULE } from './lib.ts'

type EffectObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: EffectModifiers
  generatorKey: GeneratorKey
  coerce?: boolean
}

export class EffectObject extends TsSnippet {
  type = 'object' as const
  objectProperties: EffectObjectProperties | null
  recordProperties: EffectRecord | null
  modifiers: EffectModifiers

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      coerce = false,
    }: EffectObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { properties, required, additionalProperties } = objectSchema

    const hasProperties = properties && !isEmpty(properties)

    this.recordProperties = additionalProperties
      ? new EffectRecord({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
        namedKeys: hasProperties ? Object.keys(properties) : [],
        coerce,
      })
      : null

    this.objectProperties = hasProperties
      ? new EffectObjectProperties({
        context,
        generatorKey,
        destinationPath,
        properties,
        // 'required' lists which PROPERTIES are required — it is not
        // about the object itself. Each property's optionality renders
        // at that property's own leaf via its modifiers.
        required,
        coerce,
      })
      : null

    this.register({
      imports: { [LIB_MODULE]: libImports(modifiers) },
      destinationPath,
    })
  }

  override toString(): string {
    const { objectProperties, recordProperties } = this

    // Properties plus additionalProperties: the struct with an index
    // signature. The record's key leaves out the named keys (see
    // EffectRecordKey), so it checks only the other keys.
    if (objectProperties && recordProperties) {
      return applyModifiers(
        `${LIB}.StructWithRest(${objectProperties}, [${recordProperties}])`,
        this.modifiers,
      )
    }

    return applyModifiers(
      recordProperties?.toString() ?? objectProperties?.toString() ??
        `${LIB}.Struct({})`,
      this.modifiers,
    )
  }
}

type Visibility = {
  readOnly: boolean
  writeOnly: boolean
}

type EffectObjectPropertiesArgs = {
  context: GenerateContextType
  destinationPath: string
  properties: Record<string, OasSchema | OasRef<'schema'> | CustomValue>
  required: OasObject['required']
  generatorKey: GeneratorKey
  coerce?: boolean
}

class EffectObjectProperties extends TsSnippet {
  properties: Record<string, TypeSystemValue>
  required: readonly string[]
  /** Per-property readOnly/writeOnly. Not rendered: one variant. */
  visibility: Record<string, Visibility>

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      properties,
      required,
      coerce = false,
    }: EffectObjectPropertiesArgs,
  ) {
    super({ context, generatorKey })

    this.required = required

    // The property loop: every value comes from the router — a snippet,
    // never rendered text. Optionality flows into each leaf's modifiers.
    this.properties = Object.fromEntries(
      Object.entries(properties).map(([key, property]) => [
        key,
        toEffectValueImpl({
          destinationPath,
          schema: property,
          required: required.includes(key),
          context,
          coerce,
        }),
      ]),
    )

    this.visibility = Object.fromEntries(
      Object.entries(properties).map(([key, property]) => [
        key,
        {
          readOnly: 'readOnly' in property && property.readOnly === true,
          writeOnly: 'writeOnly' in property && property.writeOnly === true,
        },
      ]),
    )
  }

  override toString(): string {
    // handleKey quotes keys that aren't valid identifiers.
    const fields = Object.entries(this.properties)
      .map(([key, value]) => `${handleKey(key)}: ${value}`)
      .join(', ')

    return `${LIB}.Struct({${fields}})`
  }
}

type EffectRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
  /** The keys `properties` names beside the record, which the record must not check. */
  namedKeys: string[]
  coerce?: boolean
}

class EffectRecord extends TsSnippet {
  /**
   * The regex literal for "any string except the named keys", or
   * `undefined` for a plain string key. `additionalProperties` covers only
   * the keys `properties` does not name, but `Schema.Record` beside a struct
   * checks every key, so a typed record rejected the named ones (#101).
   */
  keyPattern: string | undefined
  value: TypeSystemValue

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      namedKeys,
      coerce = false,
    }: EffectRecordArgs,
  ) {
    super({ context, generatorKey })

    // additionalProperties: true (or an empty schema) means untyped
    // values — route to the unknown fallback, never throw.
    const untyped = schema === true || isEmpty(schema)

    // An untyped record accepts the named keys' values too, so it needs no
    // pattern: the plain string key renders as before.
    this.keyPattern = untyped || namedKeys.length === 0
      ? undefined
      : toRegExpLiteral(toAnyStringExceptPattern({ names: namedKeys }))

    this.value = untyped
      ? new EffectUnknown({ context, destinationPath, generatorKey })
      : toEffectValueImpl({
        destinationPath,
        schema,
        required: true,
        context,
        coerce,
      })
  }

  override toString(): string {
    const key = this.keyPattern === undefined
      ? `${LIB}.String`
      : `${LIB}.String.check(${LIB}.isPattern(${this.keyPattern}))`

    return `${LIB}.Record(${key}, ${this.value})`
  }
}
