import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createRecord } from '@skmtc/lang-csharp/createIdentifier'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsHeritage } from '@skmtc/lang-csharp/CsHeritage'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { findInlineType } from '@skmtc/lang-csharp/findInlineType'
import { toInlineRecordName, toInlineRecordPath } from './base.ts'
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
  recordProperties: CsStjReadOnlyDictionary | null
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

    this.recordProperties = hasProperties ? null : new CsStjReadOnlyDictionary({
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

type CsStjDeclaredObjectArgs = CsStjObjectArgs & {
  /** The name of the type that the declaration declares. */
  typeName: string
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is the body of a record. With none it is the base of
 * a class that extends a dictionary. `toIdentifierType` in `base.ts`
 * gives the definition its kind by the same rule: a record, or a class.
 */
export class CsStjDeclaredObject extends CsSnippet {
  type = 'object' as const
  objectProperties: CsStjRecord | null
  recordProperties: CsStjDictionary | null
  modifiers: Modifiers

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      typeName,
    }: CsStjDeclaredObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new CsStjRecord({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        typeName,
      })
      : null

    this.recordProperties = hasProperties ? null : new CsStjDictionary({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema.additionalProperties,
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
 * A second schema with the same name stops the run (`findInlineType`): a
 * component of that name has the same file.
 */
class CsStjInlineRecord extends CsSnippet {
  name: string
  properties: Record<string, TypeSystemValue>
  annotation: CsStjOptional

  constructor(
    { context, generatorKey, objectSchema, modifiers }: CsStjInlineRecordArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineRecordName(objectSchema.stackTrail)
    this.annotation = new CsStjOptional({ type: this.name, modifiers })

    const recordPath = toInlineRecordPath(this.name, context)

    const record = new CsStjRecord({
      context,
      generatorKey,
      destinationPath: recordPath,
      objectSchema,
      typeName: this.name,
    })

    this.properties = record.properties

    findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath: recordPath,
    }) ??
      this.defineAndRegister({
        identifier: createRecord(this.name),
        value: record,
        destinationPath: recordPath,
      })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjAdditionalPropertiesArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The `additionalProperties` of the object. */
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  generatorKey: GeneratorKey
}

/**
 * What an object says about the values of its other keys. It renders
 * nothing: the two dictionaries read `value`.
 *
 * No `additionalProperties`, a boolean and an empty schema say nothing
 * about the values, and give `JsonElement`.
 */
class CsStjAdditionalProperties {
  value: TypeSystemValue

  constructor(
    { context, generatorKey, destinationPath, schema }:
      CsStjAdditionalPropertiesArgs,
  ) {
    this.value =
      schema === undefined || typeof schema === 'boolean' || isEmpty(schema)
        ? new CsStjUnknown({
          context,
          generatorKey,
          destinationPath,
          modifiers: { required: true },
          position: undefined,
        })
        : toCsStjType({ destinationPath, schema, required: true, context })
  }
}

type CsStjReadOnlyDictionaryArgs = CsStjAdditionalPropertiesArgs & {
  modifiers: Modifiers
}

/** An object with no properties where a type is written: `IReadOnlyDictionary<string, T>`. */
export class CsStjReadOnlyDictionary extends CsSnippet {
  // The type of the values: the contract that peers read.
  value: TypeSystemValue
  annotation: CsStjOptional

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }:
      CsStjReadOnlyDictionaryArgs,
  ) {
    super({ context, generatorKey })

    this.value = new CsStjAdditionalProperties({
      context,
      generatorKey,
      destinationPath,
      schema,
    })
      .value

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

/**
 * An object with no properties where it is declared: the base of a class,
 * `public sealed partial class Metadata : Dictionary<string, string>;`.
 */
export class CsStjDictionary extends CsSnippet {
  // The type of the values: the contract that peers read.
  value: TypeSystemValue
  heritage: CsHeritage

  constructor(
    { context, generatorKey, destinationPath, schema }:
      CsStjAdditionalPropertiesArgs,
  ) {
    super({ context, generatorKey })

    this.value = new CsStjAdditionalProperties({
      context,
      generatorKey,
      destinationPath,
      schema,
    })
      .value

    this.heritage = new CsHeritage([
      new CsGeneric({ name: 'Dictionary', arguments: ['string', this.value] }),
    ])

    this.register({ imports: ['System.Collections.Generic'], destinationPath })
  }

  override toString(): string {
    return `${this.heritage}`
  }
}
