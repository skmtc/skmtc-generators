import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import type { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { createRecord } from '@skmtc/lang-java/createIdentifier'
import { findInlineType } from '@skmtc/lang-java/findInlineType'
import { toInlineRecordName, toInlineRecordPath } from './base.ts'
import { toJacksonType } from './Jackson.ts'
import { JacksonRecord } from './JacksonRecord.ts'
import { JacksonUnknown } from './JacksonScalars.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import { MAP } from './lib.ts'

type JacksonObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: in a component, in a list.
 *
 * An object schema has four forms. With properties it is a record, which
 * a type position can only name: `JacksonInlineRecord` declares the
 * record in a file of its own. With `additionalProperties` only it is
 * `Map<String, T>`. With neither it is `Map<String, Object>`.
 */
export class JacksonObject extends JavaSnippet {
  type = 'object' as const
  objectProperties: JacksonInlineRecord | null
  recordProperties: JacksonMap | null
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }: JacksonObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.objectProperties = hasProperties
      ? new JacksonInlineRecord({ context, generatorKey, objectSchema })
      : null

    this.recordProperties = hasProperties ? null : new JacksonMap({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema.additionalProperties || true,
    })
  }

  override toString(): string {
    return `${this.objectProperties ?? this.recordProperties}`
  }
}

type JacksonDeclaredObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The name of the record that the declaration declares. */
  typeName: string
}

/**
 * An object where it is declared: the value of a model's own definition.
 *
 * With properties it is a record with a component for each. With none it
 * is a record with the one component `value`, of the map that the type
 * position writes ({@link JacksonObject}).
 */
export class JacksonDeclaredObject extends JavaSnippet {
  declaration: JacksonRecord | JacksonValueRecord
  javadoc: JavaDoc
  annotations: JavaAnnotations

  constructor(
    { context, generatorKey, destinationPath, objectSchema, typeName }: JacksonDeclaredObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.declaration = isEmpty(objectSchema.properties ?? {})
      ? new JacksonValueRecord({
        context,
        destinationPath,
        generatorKey,
        typeName,
        description: objectSchema.description,
        type: new JacksonObject({
          context,
          generatorKey,
          destinationPath,
          objectSchema,
          modifiers: { required: true },
        }),
      })
      : new JacksonRecord({ context, generatorKey, destinationPath, objectSchema })

    this.javadoc = this.declaration.javadoc
    this.annotations = this.declaration.annotations
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

type JacksonInlineRecordArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a record declared in a file of its
 * own, and its name. The name comes from where the schema is in the
 * document, so each walk of one schema gives one record, from any file.
 * A second schema with the same name stops the run (`findInlineType`): a
 * component of that name has the same file.
 */
class JacksonInlineRecord extends JavaSnippet {
  name: string
  properties: Record<string, TypeSystemValue>

  constructor(
    { context, generatorKey, objectSchema }: JacksonInlineRecordArgs,
  ) {
    super({ context, generatorKey })

    this.name = toInlineRecordName(objectSchema.stackTrail)

    // A public type is in the file of its name.
    const recordPath = toInlineRecordPath(this.name, context)

    const record = new JacksonRecord({
      context,
      generatorKey,
      destinationPath: recordPath,
      objectSchema,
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
    return this.name
  }
}

type JacksonMapArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: true | OasSchema | OasRef<'schema'>
  generatorKey: GeneratorKey
}

/**
 * A map with string keys: `Map<String, T>`. `additionalProperties: true`
 * and an empty schema say nothing about the values, and give
 * `Map<String, Object>`.
 */
class JacksonMap extends JavaSnippet {
  map: JavaTypeName
  value: TypeSystemValue

  constructor(
    { context, generatorKey, destinationPath, schema }: JacksonMapArgs,
  ) {
    super({ context, generatorKey })

    this.map = new JavaTypeName({ context, destinationPath, qualifiedName: MAP })

    this.value = schema === true || isEmpty(schema)
      ? new JacksonUnknown({ context, generatorKey })
      : toJacksonType({ destinationPath, schema, required: true, context })
  }

  override toString(): string {
    return `${this.map}<String, ${this.value}>`
  }
}
