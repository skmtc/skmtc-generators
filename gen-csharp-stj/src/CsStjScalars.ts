import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type {
  OasBoolean,
  OasDiscriminator,
  OasInteger,
  OasNumber,
  OasRef,
  OasSchema,
  OasString,
} from '@skmtc/core/oas'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import {
  BOOL,
  DOUBLE,
  INTEGER_FORMATS,
  JSON_ELEMENT,
  LONG,
  NUMBER_FORMATS,
  STRING,
  STRING_FORMATS,
} from './base.ts'
import { CsStjLeaf, type Position } from './CsStjLeaf.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  destinationPath: string
  schema: Schema
  modifiers: Modifiers
  position: Position
  generatorKey: GeneratorKey
}

/**
 * A string: `string`, or the type of its format (`DateTimeOffset`,
 * `DateOnly`, `Guid`, `byte[]`).
 *
 * An inline enum is a `string`: its values have no type of their own to
 * be members of. A component that is an enum has one: see `CsStjEnum`.
 */
export class CsStjString extends CsSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, schema, modifiers, position, generatorKey }:
      ScalarArgs<OasString>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: STRING_FORMATS.get(schema.format ?? '') ?? STRING,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A number: `double`, or `float` for the format `float`. */
export class CsStjNumber extends CsSnippet {
  type = 'number' as const
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, schema, modifiers, position, generatorKey }:
      ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: NUMBER_FORMATS.get(schema.format ?? '') ?? DOUBLE,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `long`, or `int` for the format `int32`. */
export class CsStjInteger extends CsSnippet {
  type = 'integer' as const
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, schema, modifiers, position, generatorKey }:
      ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: INTEGER_FORMATS.get(schema.format ?? '') ?? LONG,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

export class CsStjBoolean extends CsSnippet {
  type = 'boolean' as const
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, schema, modifiers, position, generatorKey }:
      ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: BOOL,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjUnknownArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  position: Position
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `JsonElement`, the JSON as
 * `System.Text.Json` read it. It never throws.
 */
export class CsStjUnknown extends CsSnippet {
  type = 'unknown' as const
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, modifiers, position, generatorKey, schema }:
      CsStjUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: JSON_ELEMENT,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  position: Position
  generatorKey: GeneratorKey
  schema: OasSchema | OasRef<'schema'>
}

/**
 * A `oneOf` or an `anyOf`: `JsonElement`, the JSON of the value as the
 * API sent it.
 *
 * C# has no type that is one of several types. The caller reads the value
 * into the member it expects with `element.Deserialize<Cat>()`, and
 * writes one with `JsonSerializer.SerializeToElement(cat)`. The members
 * are not rendered: the type does not name them.
 */
export class CsStjUnion extends CsSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    {
      context,
      destinationPath,
      discriminator,
      modifiers,
      position,
      generatorKey,
      schema,
    }: CsStjUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: JSON_ELEMENT,
      modifiers,
      position,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
