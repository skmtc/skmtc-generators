import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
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
import { CsStjLeaf } from './CsStjLeaf.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: Schema
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A string: `string`, or the type of its format (`DateTimeOffset`,
 * `DateOnly`, `Guid`, `byte[]`).
 *
 * An enum of one value is a `string`. The parser makes each enum of two
 * values or more a component, which is a C# enum: see `CsStjEnum`.
 */
export class CsStjString extends CsSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, schema, modifiers, generatorKey }: ScalarArgs<
      OasString
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: schema.format.map((format) => STRING_FORMATS.get(format) ?? nothing).valueOr(STRING),
      modifiers,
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
    { context, destinationPath, schema, modifiers, generatorKey }: ScalarArgs<
      OasNumber
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: schema.format.map((format) => NUMBER_FORMATS.get(format) ?? nothing).valueOr(DOUBLE),
      modifiers,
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
    { context, destinationPath, schema, modifiers, generatorKey }: ScalarArgs<
      OasInteger
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: schema.format.map((format) => INTEGER_FORMATS.get(format) ?? nothing).valueOr(LONG),
      modifiers,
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
    { context, destinationPath, schema, modifiers, generatorKey }: ScalarArgs<
      OasBoolean
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: BOOL,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjUnknownArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  generatorKey: GeneratorKey
  schema?: OasSchema | OasRef<'schema'>
}

/**
 * A schema that says nothing about its value: `JsonElement`, the JSON as
 * `System.Text.Json` read it. It never throws.
 */
export class CsStjUnknown extends CsSnippet {
  type = 'unknown' as const
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    { context, destinationPath, modifiers, generatorKey, schema }:
      CsStjUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: JSON_ELEMENT,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type CsStjUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  discriminator: Maybe<OasDiscriminator>
  modifiers: Modifiers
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
  discriminator: Maybe<string>
  modifiers: Modifiers
  annotation: CsStjLeaf

  constructor(
    {
      context,
      destinationPath,
      discriminator,
      modifiers,
      generatorKey,
      schema,
    }: CsStjUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    this.annotation = new CsStjLeaf({
      context,
      destinationPath,
      leaf: JSON_ELEMENT,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
