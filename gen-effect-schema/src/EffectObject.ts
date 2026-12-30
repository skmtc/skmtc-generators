import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { SnippetBase } from '@skmtc/core/SnippetBase'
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
import { EffectCheck } from './EffectCheck.ts'
import { EffectUnknown } from './EffectScalars.ts'
import { LIB, LIB_MODULE } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type EffectObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: EffectModifiers
  generatorKey: GeneratorKey
  coerce?: boolean
}

export class EffectObject extends TsSnippet {
  type = 'object' as const
  objectProperties: Maybe<EffectObjectProperties>
  recordProperties: Maybe<EffectRecord>
  content: EffectObjectProperties | EffectStructWithRest | EffectRecord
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

    const { properties, required } = objectSchema

    const hasProperties = !isEmpty(properties)

    const record: Maybe<EffectRecord> = objectSchema.additionalProperties.map((schema) =>
      new EffectRecord({
        context,
        generatorKey,
        destinationPath,
        schema,
        namedKeys: Object.keys(properties),
        coerce,
      })
    )

    const struct = new EffectObjectProperties({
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

    this.recordProperties = record
    this.objectProperties = hasProperties ? new Present(struct) : nothing

    this.content = record
      .map((record) =>
        hasProperties ? new EffectStructWithRest({ context, struct, record }) : record
      )
      .valueOr(struct)

    this.register({
      imports: { [LIB_MODULE]: libImports(modifiers) },
      destinationPath,
    })
  }

  override toString(): string {
    return applyModifiers(this.content, this.modifiers)
  }
}

type EffectStructWithRestArgs = {
  context: GenerateContextType
  struct: EffectObjectProperties
  record: EffectRecord
}

/**
 * Properties plus additionalProperties: the struct with an index signature.
 * The record's key leaves out the named keys (see `EffectRecord.keyChecks`),
 * so it checks only the other keys.
 */
class EffectStructWithRest extends SnippetBase {
  struct: EffectObjectProperties
  record: EffectRecord

  constructor({ context, struct, record }: EffectStructWithRestArgs) {
    super({ context })

    this.struct = struct
    this.record = record
  }

  override toString(): string {
    return `${LIB}.StructWithRest(${this.struct}, [${this.record}])`
  }
}

type Visibility = {
  readOnly: boolean
  writeOnly: boolean
}

type EffectObjectPropertiesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
          readOnly: 'readOnly' in property && property.readOnly,
          writeOnly: 'writeOnly' in property && property.writeOnly,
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
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
  /** The keys `properties` names beside the record, which the record must not check. */
  namedKeys: string[]
  coerce?: boolean
}

class EffectRecord extends TsSnippet {
  /**
   * The check that a key is none of the named keys: `nothing` for a plain
   * string key. `additionalProperties` covers only the keys `properties`
   * does not name, but `Schema.Record` beside a struct checks every key, so
   * a typed record rejected the named ones (#101).
   */
  keyChecks: Maybe<Group<EffectCheck>>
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

    this.value = toEffectValueImpl({
      destinationPath,
      schema,
      required: true,
      context,
      coerce,
    })

    // An untyped record (`additionalProperties: true`, or an empty schema)
    // accepts the named keys' values too, so it needs no pattern: its key is
    // a plain string.
    const pattern = this.value instanceof EffectUnknown || namedKeys.length === 0
      ? nothing
      : new EffectCheck({
        context,
        name: 'isPattern',
        value: toRegExpLiteral(toAnyStringExceptPattern({ names: namedKeys })),
      })

    this.keyChecks = Group.from(new List<EffectCheck>([pattern]), '.check(', ')')
  }

  override toString(): string {
    return `${LIB}.Record(${LIB}.String${this.keyChecks}, ${this.value})`
  }
}
