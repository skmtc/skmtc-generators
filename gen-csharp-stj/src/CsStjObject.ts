import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemObjectProperties, TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsGeneric } from '@skmtc/lang-csharp/CsGeneric'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toCsStjType } from './CsStj.ts'
import { CsStjOptional } from './CsStjOptional.ts'
import { CsStjUnknown } from './CsStjScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type CsStjObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object with no properties where a type is written: in a property, in
 * a list. It is a dictionary with string keys.
 *
 * An object with properties is a record, and a type position only names
 * it. The parser makes each such object a component, so the position has
 * a `$ref` to it (see the router).
 */
export class CsStjObject extends CsSnippet {
  type = 'object' as const
  objectProperties: Maybe<TypeSystemObjectProperties> = nothing
  recordProperties: Maybe<CsStjDictionary>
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

    this.recordProperties = new Present(
      new CsStjDictionary({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        modifiers,
      }),
    )
  }

  override toString(): string {
    return `${this.recordProperties}`
  }
}

type CsStjDictionaryArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The schema of the values: `nothing` for an object that says nothing about them. */
  schema: Maybe<OasSchema | OasRef<'schema'>>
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

    this.value = schema
      .map((schema): TypeSystemValue => toCsStjType({ destinationPath, schema, required: true, context }))
      .valueOrElse(() =>
        new CsStjUnknown({
          context,
          generatorKey,
          destinationPath,
          modifiers: { required: true, nullable: false },
        })
      )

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
