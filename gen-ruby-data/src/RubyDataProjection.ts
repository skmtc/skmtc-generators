import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType, TypeSystemArgs } from '@skmtc/core/TypeSystem'
import { createConstant } from '@skmtc/lang-ruby/createIdentifier'
import {
  RubyDataBase,
  RubyDataDeclaration,
  RubyDataInlineFile,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { RubyDataClass } from './RubyDataClass.ts'
import { RubyDataEnum } from './RubyDataString.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a `Data` class for an object with properties, and a module
 * of constants for an enum.
 *
 * ```ruby
 * # An order.
 * Order = Data.define(:id, :status) do … end
 *
 * module OrderStatus
 *   PENDING = "pending"
 * end
 * ```
 */
export class RubyDataProjection extends RubyDataBase {
  value: RubyDataClass | RubyDataEnum
  // The comment above the declaration: Ruby's definition reads it here.
  description: Stringable | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = new RubyDataDeclared({
      context,
      destinationPath,
      schema: context.resolveSchemaRefOnce(ref),
      name: settings.identifier.name,
    }).value

    this.description = this.value.description
  }

  // These two statics let the engine declare an inline object that no
  // class holds (`insertNormalizedModel`). The place of the schema gives
  // the name of its class, as `RubyDataInlineFile` has it.
  static schemaToValueFn = (
    { context, schema, destinationPath }: TypeSystemArgs<SchemaType>,
  ) => {
    return new RubyDataDeclared({
      context,
      destinationPath,
      schema,
      name: new RubyDataInlineFile({ context, stackTrail: schema.stackTrail })
        .name,
    }).value
  }

  static createIdentifier = createConstant

  override toString(): string {
    return `${this.value}`
  }
}

type RubyDataDeclaredArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: SchemaType
  /** The constant that holds the declaration, as the code of the file reads it. */
  name: string
}

/**
 * What follows the name of a declaration: the class of an object with
 * properties, or the module of an enum. `RubyDataDeclaration` in
 * `base.ts` reads which one the schema has. This class is the one place
 * that makes its producer.
 */
class RubyDataDeclared {
  value: RubyDataClass | RubyDataEnum

  constructor(
    { context, destinationPath, schema, name }: RubyDataDeclaredArgs,
  ) {
    const generatorKey = toGeneratorOnlyKey({ generatorId: RubyDataBase.id })
    const { object, enumeration } = new RubyDataDeclaration(schema)

    // The entry leaves out a model of any other kind, so the last branch
    // is reached only when another generator inserts such a model.
    if (object !== undefined) {
      this.value = new RubyDataClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema: object,
        name,
      })
    } else if (enumeration !== undefined) {
      this.value = new RubyDataEnum({
        context,
        generatorKey,
        stringSchema: enumeration,
      })
    } else {
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is of the type '${schema.type}', which has no declaration in Ruby: only an object with properties and a string with an enum have one.`,
      )
    }
  }
}
