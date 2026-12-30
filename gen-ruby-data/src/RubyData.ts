import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { RubyDataSubject } from './base.ts'
import { rubyDataEntry } from './mod.ts'
import { RubyDataArray } from './RubyDataArray.ts'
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
import { RubyDataString } from './RubyDataString.ts'
import { RubyDataUnion } from './RubyDataUnion.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export type RubyDataValueArgs = {
  context: GenerateContextType
  /** The file of the code that holds the value. */
  destinationPath: WorkspacePath
  schema: SchemaType
  required: boolean
  /** Whether the place of the schema says `nullable`: a `$ref` can, for the model it names. */
  nullable?: boolean
  /** The two expressions that hold the value: its JSON form and its Ruby form. */
  subject: RubyDataSubject
  /**
   * The pointer of each component with no declaration that is written in
   * place on the way to the schema. The router adds to it, and a caller
   * gives none.
   */
  inPlace?: readonly string[]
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
  {
    schema,
    destinationPath,
    required,
    nullable,
    context,
    subject,
    inPlace = [],
  }: RubyDataValueArgs,
): RubyDataValue => {
  const modifiers: Modifiers = {
    required,
    nullable: nullable ?? ('nullable' in schema && schema.nullable),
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
        inPlace,
      })
    case 'array':
      return new RubyDataArray({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        subject,
        inPlace,
      })
    case 'object':
      if (!isEmpty(schema.properties)) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is an object with properties where a value is written, which gen-ruby-data cannot render: Ruby can only name a Data class there. The parser makes each object of the document a component, so such a position has a $ref.`,
        )
      }

      return new RubyDataObject({
        context,
        destinationPath,
        objectSchema: schema,
        modifiers,
        generatorKey,
        subject,
        inPlace,
      })
    case 'union':
      return new RubyDataUnion({
        context,
        generatorKey,
        destinationPath,
        schema,
        modifiers,
        subject,
        inPlace,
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
