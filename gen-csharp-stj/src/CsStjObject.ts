import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createRecord } from '@skmtc/lang-csharp/createIdentifier'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { findInlineType } from '@skmtc/lang-csharp/findInlineType'
import { toInlineTypeName } from '@skmtc/lang-csharp/toInlineTypeName'
import { toCsStjType } from './CsStj.ts'
import { CsStjOptional } from './CsStjOptional.ts'
import { CsStjRecord } from './CsStjRecord.ts'
import { CsStjUnknown } from './CsStjScalars.ts'

type CsStjObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a property, in a list.
 *
 * With properties it is a record, which a type position can only name:
 * `CsStjInlineRecord` declares the record in a file of its own. With none
 * it is a dictionary with string keys.
 */
export class CsStjObject extends CsSnippet {
  type = 'object' as const
  objectProperties: CsStjInlineRecord | null
  recordProperties: CsStjDictionary | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      CsStjObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new CsStjInlineRecord({
        context,
        generatorKey,
        objectSchema,
        modifiers,
      })
      : null

    this.recordProperties = hasProperties ? null : new CsStjDictionary({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema.additionalProperties,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.objectProperties ?? this.recordProperties}`
  }
}

type CsStjInlineRecordArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a record declared in a file of its
 * own, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one record, from any file.
 * The first walk declares the record, and each later one finds it.
 *
 * A second schema with the same name stops the run (`findInlineType`): a
 * component of that name has the same file.
 */
class CsStjInlineRecord extends CsSnippet {
  name: string
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  annotation: CsStjOptional

  constructor(
    { context, generatorKey, objectSchema, modifiers }: CsStjInlineRecordArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineTypeName(objectSchema.stackTrail)
    this.annotation = new CsStjOptional({ type: this.name, modifiers })

    // One file for each record, named after it, as a model has. The
    // engine adds the suffix of generated files to the path of a model,
    // and this path gets the same one.
    const destinationPath = applyGeneratedSuffix(
      `@/${this.name}.cs`,
      context.settings?.generatedSuffix ?? '.generated',
    )

    const declared = findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath,
    })?.value

    const record = declared instanceof CsStjRecord
      ? declared
      : this.defineAndRegister({
        identifier: createRecord(this.name),
        value: new CsStjRecord({
          context,
          generatorKey,
          destinationPath,
          objectSchema,
          typeName: this.name,
        }),
        destinationPath,
      }).value

    this.properties = record.properties
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjDictionaryArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The `additionalProperties` of the object. */
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object with no properties: `IReadOnlyDictionary<string, T>`.
 *
 * No `additionalProperties` and a boolean say nothing about the values,
 * and give `JsonElement`.
 */
export class CsStjDictionary extends CsSnippet {
  // The type of the values: the contract that peers read.
  value: TypeSystemValue
  annotation: CsStjOptional

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }:
      CsStjDictionaryArgs,
  ) {
    super({ context, generatorKey })

    this.value = schema === undefined || typeof schema === 'boolean'
      ? new CsStjUnknown({
        context,
        generatorKey,
        destinationPath,
        modifiers: { required: true },
      })
      : toCsStjType({ destinationPath, schema, required: true, context })

    this.annotation = new CsStjOptional({
      type: new CsGeneric({
        name: 'IReadOnlyDictionary',
        arguments: ['string', this.value],
      }),
      modifiers,
    })

    this.register({ imports: ['System.Collections.Generic'], destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
