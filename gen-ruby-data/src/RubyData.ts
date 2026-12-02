import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { RubyDataSubject } from './base.ts'
import { rubyDataEntry } from './mod.ts'
import { RubyDataArray } from './RubyDataArray.ts'
import { RubyDataClass } from './RubyDataClass.ts'
import type { RubyDataValue } from './RubyDataConversion.ts'
import { RubyDataObject } from './RubyDataObject.ts'
import { RubyDataRef } from './RubyDataRef.ts'
import {
  RubyDataBoolean,
  RubyDataCustom,
  RubyDataInteger,
  RubyDataNumber,
  RubyDataUnknown,
  RubyDataVoid,
} from './RubyDataScalars.ts'
import { RubyDataEnum, RubyDataString } from './RubyDataString.ts'
import { RubyDataUnion } from './RubyDataUnion.ts'

export type RubyDataValueArgs = {
  context: GenerateContextType
  /** The file of the code that holds the value. */
  destinationPath: string
  schema: SchemaType
  required: boolean | undefined
  /** Whether the place of the schema says `nullable`: a `$ref` can, for the model it names. */
  nullable?: boolean
  /** The two expressions that hold the value: its JSON form and its Ruby form. */
  subject: RubyDataSubject
}

/**
 * The router for a schema where a value is written: in a member, in an
 * array, in a hash. It is the one place where the type of a schema
 * chooses its producer.
 *
 * The producer renders the YARD type of the value (`Array<Pet>`), and
 * holds the two expressions that change the value between its JSON form
 * and its Ruby form (`decode` and `encode`).
 *
 * It is exported for generators that read and write values of their
 * own, such as the body and the result of a client method.
 */
export const toRubyDataValue = (
  { schema, destinationPath, required, nullable, context, subject }:
    RubyDataValueArgs,
): RubyDataValue => {
  const modifiers: Modifiers = {
    required,
    nullable: nullable ?? ('nullable' in schema ? schema.nullable : undefined),
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: rubyDataEntry.id })

  switch (schema.type) {
    case 'custom':
      return new RubyDataCustom({
        context,
        generatorKey,
        modifiers,
        subject,
        name: schema,
      })
    case 'ref':
      return new RubyDataRef({
        context,
        destinationPath,
        ref: schema,
        modifiers,
        subject,
      })
    case 'array':
      return new RubyDataArray({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        subject,
      })
    case 'object':
      return new RubyDataObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        subject,
      })
    case 'union':
      return new RubyDataUnion({
        context,
        generatorKey,
        stackTrail: schema.stackTrail,
        modifiers,
        subject,
      })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-ruby-data cannot render: a Data class has no class that it inherits its members from. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new RubyDataString({
        context,
        stringSchema: schema,
        modifiers,
        destinationPath,
        generatorKey,
        subject,
      })
    case 'number':
      return new RubyDataNumber({
        context,
        generatorKey,
        stackTrail: schema.stackTrail,
        modifiers,
        subject,
      })
    case 'integer':
      return new RubyDataInteger({
        context,
        generatorKey,
        stackTrail: schema.stackTrail,
        modifiers,
        subject,
      })
    case 'boolean':
      return new RubyDataBoolean({
        context,
        generatorKey,
        stackTrail: schema.stackTrail,
        modifiers,
        subject,
      })
    case 'void':
      return new RubyDataVoid({ context, generatorKey, modifiers, subject })
    case 'unknown':
      return new RubyDataUnknown({
        context,
        generatorKey,
        stackTrail: schema.stackTrail,
        modifiers,
        subject,
      })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

export type RubyDataDeclarationArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the constant that the declaration declares. */
  name: string
}

/**
 * The router for a schema as the value of a model's own declaration.
 * Ruby declares two kinds of schema. The entry leaves out a model of any
 * other kind (`isSupported` in `base.ts`), so the last case is reached
 * only when the two rules differ.
 */
export const toRubyDataDeclaredValue = (
  { schema, destinationPath, context, name }: RubyDataDeclarationArgs,
): RubyDataClass | RubyDataEnum => {
  const generatorKey = toGeneratorOnlyKey({ generatorId: rubyDataEntry.id })

  switch (schema.type) {
    case 'object':
      return new RubyDataClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema: schema,
        name,
      })
    case 'string':
      return new RubyDataEnum({ context, generatorKey, stringSchema: schema })
    default:
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is of the type '${schema.type}', which has no declaration in Ruby: only an object with properties and a string with an enum have one.`,
      )
  }
}
