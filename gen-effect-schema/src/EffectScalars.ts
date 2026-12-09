import { TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Maybe } from '@skmtc/core/Nothing'
import {
  applyModifiers,
  type EffectModifiers,
  libImports,
} from './modifiers.ts'
import { EffectCheck } from './EffectCheck.ts'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { LIB, LIB_MODULE } from './lib.ts'
import { toLiterals, withNullMember } from './literals.ts'

type ScalarArgs<Schema> = {
  context: GenerateContextType
  schema: Schema
  modifiers: EffectModifiers
  destinationPath: string
  generatorKey: GeneratorKey
  /** Query-string mode: decode from the string a URL carries. */
  coerce?: boolean
}

type NumericSchema = OasNumber | OasInteger

/**
 * `minimum` / `maximum` / `multipleOf` as Effect filters. Shared by the
 * number and integer leaves, which differ only in their base schema.
 */
const numericChecks = (
  context: GenerateContextType,
  schema: NumericSchema,
): Maybe<Group<EffectCheck>> => {
  const minimum = schema.minimum.map((value) =>
    new EffectCheck({
      context,
      name: schema.exclusiveMinimum ? 'isGreaterThan' : 'isGreaterThanOrEqualTo',
      value,
    })
  )

  const maximum = schema.maximum.map((value) =>
    new EffectCheck({
      context,
      name: schema.exclusiveMaximum ? 'isLessThan' : 'isLessThanOrEqualTo',
      value,
    })
  )

  const multipleOf = schema.multipleOf.map((value) =>
    new EffectCheck({ context, name: 'isMultipleOf', value })
  )

  return Group.from(new List([minimum, maximum, multipleOf]), '.check(', ')')
}

/**
 * What a numeric leaf imports from `effect`: the library, `Effect` for a
 * default, and `SchemaTransformation` for an enum narrowed under `coerce`
 * (see `toLiterals`).
 */
const numericImports = (
  modifiers: EffectModifiers,
  coerce: boolean,
  enums: Maybe<readonly unknown[]>,
): string[] =>
  coerce && enums.map((values) => values.length > 0).valueOr(false)
    ? [...libImports(modifiers), 'SchemaTransformation']
    : libImports(modifiers)

export class EffectNumber extends TsSnippet {
  type = 'number' as const
  modifiers: EffectModifiers
  coerce: boolean
  enums: Maybe<number[] | (number | null)[]>
  checks: Maybe<Group<EffectCheck>>

  constructor(
    {
      context,
      schema,
      modifiers,
      destinationPath,
      generatorKey,
      coerce = false,
    }: ScalarArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.coerce = coerce
    this.enums = schema.enums
    this.checks = numericChecks(context, schema)

    this.register({
      imports: {
        [LIB_MODULE]: numericImports(modifiers, coerce, schema.enums),
      },
      destinationPath,
    })
  }

  override toString(): string {
    // Finite, not Number: a JSON number is finite by construction, and
    // `Schema.Number` admits NaN and the infinities — which the zod
    // schema of the same component refuses, as the agreement test found.
    const base = this.coerce ? `${LIB}.FiniteFromString` : `${LIB}.Finite`
    // An empty `enum: []` goes to `toLiterals` too: it accepts nothing.
    const content = this.enums
      .map((enums) => toLiterals(enums, this.coerce ? base : undefined))
      .valueOr(`${base}${this.checks}`)

    return applyModifiers(content, withNullMember(this.modifiers, this.enums))
  }
}

export class EffectInteger extends TsSnippet {
  type = 'integer' as const
  modifiers: EffectModifiers
  coerce: boolean
  format: Maybe<'int32' | 'int64'>
  enums: Maybe<number[] | (number | null)[]>
  checks: Maybe<Group<EffectCheck>>

  constructor(
    {
      context,
      schema,
      modifiers,
      destinationPath,
      generatorKey,
      coerce = false,
    }: ScalarArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.coerce = coerce
    this.format = schema.format
    this.enums = schema.enums
    this.checks = numericChecks(context, schema)

    this.register({
      imports: {
        [LIB_MODULE]: numericImports(modifiers, coerce, schema.enums),
      },
      destinationPath,
    })
  }

  override toString(): string {
    // `Schema.Int` is `Schema.Number.check(Schema.isInt())`; further checks
    // append to it. From a string, the integer check is spelled out.
    const base = this.coerce
      ? `${LIB}.NumberFromString.check(${LIB}.isInt())`
      : `${LIB}.Int`
    const content = this.enums
      .map((enums) => toLiterals(enums, this.coerce ? base : undefined))
      .valueOr(`${base}${this.checks}`)

    return applyModifiers(content, withNullMember(this.modifiers, this.enums))
  }
}

/**
 * A boolean off a query string: only the two canonical spellings, so
 * `"false"` is false and anything else is refused — a JavaScript-style
 * coercion would read `"false"` as true.
 */
const BOOLEAN_FROM_STRING =
  `${LIB}.Literals(["true", "false"]).pipe(${LIB}.decodeTo(${LIB}.Boolean, SchemaTransformation.transform({ decode: (value) => value === "true", encode: (value) => (value ? "true" : "false") })))`

export class EffectBoolean extends TsSnippet {
  type = 'boolean' as const
  modifiers: EffectModifiers
  coerce: boolean
  enums: Maybe<boolean[] | (boolean | null)[]>

  constructor(
    {
      context,
      schema,
      modifiers,
      destinationPath,
      generatorKey,
      coerce = false,
    }: ScalarArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.coerce = coerce
    this.enums = schema.enums

    this.register({
      imports: {
        [LIB_MODULE]: coerce
          ? [...libImports(modifiers), 'SchemaTransformation']
          : libImports(modifiers),
      },
      destinationPath,
    })
  }

  override toString(): string {
    // A one-member enum narrows to the literal, which is what keeps a
    // union discriminated on `true` / `false` narrow at the consumer.
    const base = this.coerce ? BOOLEAN_FROM_STRING : `${LIB}.Boolean`
    const content = this.enums
      .map((enums) => toLiterals(enums, this.coerce ? base : undefined))
      .valueOr(base)

    return applyModifiers(content, withNullMember(this.modifiers, this.enums))
  }
}

type EffectUnknownArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
  /**
   * The originating schema node — for fine-grained attribution.
   * Optional: also built internally (a record's untyped value) with no
   * originating node, in which case the pointer is inherited.
   */
  schema?: OasSchema | OasRef<'schema'>
  /**
   * Effect requires the key of a `Schema.Unknown` property to be present, so
   * an optional property needs `Schema.optional` like any other. Without
   * modifiers the value is required: a record's value, for example.
   */
  modifiers?: EffectModifiers
}

export class EffectUnknown extends TsSnippet {
  type = 'unknown' as const
  modifiers: EffectModifiers

  constructor(
    { context, destinationPath, generatorKey, schema, modifiers = { required: true } }:
      EffectUnknownArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.register({ imports: { [LIB_MODULE]: libImports(modifiers) }, destinationPath })
  }

  override toString(): string {
    return applyModifiers(`${LIB}.Unknown`, this.modifiers)
  }
}

// `OasVoid` is not part of the `OasSchema` union, so it can't flow
// through `SnippetBase.schema` — a void snippet inherits its ancestor /
// key-derived pointer.
type EffectVoidArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
}

export class EffectVoid extends TsSnippet {
  type = 'void' as const

  constructor({ context, generatorKey, destinationPath }: EffectVoidArgs) {
    super({ context, generatorKey })

    this.register({ imports: { [LIB_MODULE]: [LIB] }, destinationPath })
  }

  override toString(): string {
    return `${LIB}.Void`
  }
}
