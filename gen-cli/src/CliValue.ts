import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { match, P } from 'ts-pattern'
import type { CliField } from './CliField.ts'
import { UnionMembers } from './BodyShape.ts'
import type { FromFile, Scalar } from './enrichments.ts'
import { LIB_PARSE } from './paths.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** The kinds of value an option or positional takes (spec R11). `--schema` prints them. */
export type CliValueKind = 'string' | 'enum' | 'number' | 'integer' | 'boolean' | 'list' | 'json' | 'file'

/** Arguments for {@link CliChoices}. */
type CliChoicesArgs = {
  context: GenerateContextType
  choices: string[]
}

/** `.choices([...])`: commander takes one of a fixed set. */
class CliChoices extends TsSnippet {
  choices: string[]

  constructor({ context, choices }: CliChoicesArgs) {
    super({ context })

    this.choices = choices
  }

  override toString(): string {
    return `.choices(${JSON.stringify(this.choices)})`
  }
}

/** Arguments for {@link CliArgParser}. */
type CliArgParserArgs = {
  context: GenerateContextType
  /** The command file, which imports the parser. */
  destinationPath: WorkspacePath
  /** The parser's name in the base file `parse.ts`. */
  parser: string
}

/**
 * `.argParser(parseInteger)`: a base-file parser reads the value. A value
 * that does not parse is a usage error (exit code 2).
 */
class CliArgParser extends TsSnippet {
  parser: string

  constructor({ context, destinationPath, parser }: CliArgParserArgs) {
    super({ context })

    this.parser = parser

    this.register({ imports: { [LIB_PARSE]: [parser] }, destinationPath })
  }

  override toString(): string {
    return `.argParser(${this.parser})`
  }
}

/** Arguments for {@link CliValue}. */
type CliValueArgs = {
  kind: CliValueKind
  /** Whether the option takes a value. A boolean flag does not. */
  takesValue: boolean
  /** The allowed values of an enum, as commander checks them; `undefined` for any other kind. */
  choices: string[] | undefined
  /** The call that reads or limits the value, or `nothing` when commander needs none. */
  call: Maybe<CliChoices | CliArgParser>
}

/**
 * How an option or positional takes its value: its kind, and the call on the
 * option that reads or limits the value. A plain string and a flag have no
 * call.
 */
export class CliValue {
  kind: CliValueKind
  takesValue: boolean
  choices: string[] | undefined
  call: Maybe<CliChoices | CliArgParser>

  constructor({ kind, takesValue, choices, call }: CliValueArgs) {
    this.kind = kind
    this.takesValue = takesValue
    this.choices = choices
    this.call = call
  }
}

/** A string, as given. */
const STRING_VALUE = new CliValue({ kind: 'string', takesValue: true, choices: undefined, call: nothing })

/** A flag with no value. */
const BOOLEAN_VALUE = new CliValue({ kind: 'boolean', takesValue: false, choices: undefined, call: nothing })

/** Arguments for {@link CliEnumValue}. */
type CliEnumValueArgs = {
  context: GenerateContextType
  /** The values of the enum. `null` is not a choice on the command line. */
  values: (Scalar | null)[]
}

/** One of a fixed set. */
class CliEnumValue extends CliValue {
  constructor({ context, values }: CliEnumValueArgs) {
    const choices = values.filter((value) => value !== null).map((value) => `${value}`)

    super({ kind: 'enum', takesValue: true, choices, call: new CliChoices({ context, choices }) })
  }
}

/** Arguments for {@link CliParsedValue}. */
type CliParsedValueArgs = CliArgParserArgs & {
  kind: CliValueKind
}

/** A number, a repeatable list, JSON or a file. */
class CliParsedValue extends CliValue {
  constructor({ context, destinationPath, kind, parser }: CliParsedValueArgs) {
    super({
      kind,
      takesValue: true,
      choices: undefined,
      call: new CliArgParser({ context, destinationPath, parser }),
    })
  }
}

/**
 * The parser that collects a repeatable option, by the type of the array's
 * resolved `items`. Items of another type are not scalars: the option takes
 * JSON (spec R11).
 */
const LIST_PARSERS: Readonly<Partial<Record<string, string>>> = {
  integer: 'collectIntegers',
  number: 'collectNumbers',
  string: 'collectStrings',
  boolean: 'collectStrings',
}

/** The kind of a parsed value, and its parser's name in the base file `parse.ts`. */
type ParsedKind = {
  kind: CliValueKind
  parser: string
}

/** The `fromFile` override (spec R11): the kind and the parser of each form of file. */
const FROM_FILE: Readonly<Record<FromFile, ParsedKind>> = {
  json: { kind: 'json', parser: 'parseJson' },
  base64: { kind: 'file', parser: 'readFileBase64' },
  binary: { kind: 'file', parser: 'readFileText' },
}

/** The kind and the parser of each number type. */
const NUMBERS: Readonly<Record<'integer' | 'number', ParsedKind>> = {
  integer: { kind: 'integer', parser: 'parseInteger' },
  number: { kind: 'number', parser: 'parseNumber' },
}

/** Arguments for {@link toCliValue}. */
type ToCliValueArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  field: CliField
}

/**
 * How one field takes its value (spec R11). The overrides `fromFile`,
 * `choices` and `array` come first, then the schema decides
 * ({@link toSchemaValue}).
 */
export const toCliValue = ({ context, destinationPath, field }: ToCliValueArgs): CliValue => {
  const at = { context, destinationPath }
  const fromFile = field.fromFile.map((format): CliValue => new CliParsedValue({ ...at, ...FROM_FILE[format] }))
  const choices = field.choices.map((values): CliValue => new CliEnumValue({ context, values }))

  return fromFile.or(choices).valueOrElse(() =>
    field.array
      ? new CliParsedValue({ ...at, kind: 'list', parser: 'collectStrings' })
      : toSchemaValue({ ...at, schema: field.schema, inBody: field.location === 'body' })
  )
}

/** Arguments for {@link toSchemaValue}. */
type ToSchemaValueArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The field's schema, resolved. */
  schema: OasSchema
  /** Whether the field is a body property: a binary one then takes a file path (spec R19). */
  inBody: boolean
}

/** The router of value kinds: how a value of one schema type is read on the command line (spec R11). */
const toSchemaValue = ({ context, destinationPath, schema, inBody }: ToSchemaValueArgs): CliValue => {
  const at = { context, destinationPath }

  switch (schema.type) {
    case 'string': {
      // Spec R19: a `format: binary` body property takes `@path`. The body base
      // file reads it, so `--dry-run` can show the path without reading.
      const binary = inBody && schema.format.map((format) => format === 'binary').valueOr(false)

      return schema.enums
        .map((values): CliValue => new CliEnumValue({ context, values }))
        .valueOrElse(() => binary ? new CliParsedValue({ ...at, kind: 'file', parser: 'parseFilePath' }) : STRING_VALUE)
    }
    case 'integer':
    case 'number':
      return new CliParsedValue({ ...at, ...NUMBERS[schema.type] })
    case 'boolean':
      return BOOLEAN_VALUE
    case 'array':
      // Spec R11: an array of objects, of arrays or of unions takes JSON text, as an object does.
      return Maybe.fromUndefined(LIST_PARSERS[schema.items.resolve().type])
        .map((parser): CliValue => new CliParsedValue({ ...at, kind: 'list', parser }))
        .valueOrElse(() => new CliParsedValue({ ...at, kind: 'json', parser: 'parseJson' }))
    case 'unknown':
      // Spec R11: a value with no type can be a string, so text that is not JSON is the string.
      return new CliParsedValue({ ...at, kind: 'json', parser: 'parseJsonOrText' })
    case 'union':
      return toUnionValue({ ...at, union: schema })
    case 'object':
    case 'intersection':
      return new CliParsedValue({ ...at, kind: 'json', parser: 'parseJson' })
    default: {
      const unhandled: never = schema

      throw new Error(`no value kind for the schema ${JSON.stringify(unhandled)}`)
    }
  }
}

/** Arguments for {@link toUnionValue}. */
type ToUnionValueArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  union: OasUnion
}

/**
 * How a union takes its value (spec R11). When every member has one type, the
 * union takes that type, as cf reads it: `--parent-id null` sends the string
 * `null`. All string enums take all their values as choices. A union of
 * other types takes JSON; with a string member, text that is not JSON is the
 * string, so `--mode auto` works without quotes.
 */
const toUnionValue = ({ context, destinationPath, union }: ToUnionValueArgs): CliValue => {
  const at = { context, destinationPath }
  const members = new UnionMembers({ union, depth: 0 }).schemas
  const every = (types: readonly string[]): boolean =>
    members.length > 0 && members.every(({ type }) => types.includes(type))
  const enums = members.map((member) =>
    match(member)
      .with({ type: 'string', enums: { inner: P.array() } }, ({ enums }) => enums.inner)
      .otherwise(() => undefined)
  )

  return match(members)
    .returnType<CliValue>()
    .when(
      () => every(['string']),
      () =>
        enums.every((values) => values !== undefined)
          ? new CliEnumValue({ context, values: [...new Set(enums.flatMap((values) => values ?? []))] })
          : STRING_VALUE,
    )
    .when(() => every(['integer']), () => new CliParsedValue({ ...at, kind: 'integer', parser: 'parseInteger' }))
    .when(
      () => every(['number', 'integer']),
      () => new CliParsedValue({ ...at, kind: 'number', parser: 'parseNumber' }),
    )
    .when(() => every(['boolean']), () => BOOLEAN_VALUE)
    .when(
      () => members.some(({ type }) => type === 'string'),
      () => new CliParsedValue({ ...at, kind: 'json', parser: 'parseJsonOrText' }),
    )
    .otherwise(() => new CliParsedValue({ ...at, kind: 'json', parser: 'parseJson' }))
}
