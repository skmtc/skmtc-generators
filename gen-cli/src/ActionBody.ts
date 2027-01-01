import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { GenerateContextType } from '@skmtc/core/generate'
import { capitalize } from '@skmtc/core/strings'
import { ZodProjection } from '@skmtc/gen-zod'
import { List } from '@skmtc/core/List'
import { handleKey, toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import { ValueSource } from './ActionValues.ts'
import type { PromptKind } from './CliOption.ts'
import type { CliArgument } from './CliArgument.ts'
import type { CliRequestBody } from './CliRequestBody.ts'
import type { CommandInputs } from './CommandInputs.ts'
import type { PropertyOptions } from './PropertyFields.ts'
import { ObjectEntry } from './ObjectEntry.ts'
import { LIB_BODY } from './paths.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link FieldPrompt}. */
type FieldPromptArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  kind: PromptKind
  /** The option's description. Empty when it has none. */
  question: string
  /** The values of an enum. */
  choices: string[]
}

/**
 * `askText('The name.')`: how the CLI asks for a required body option that
 * is missing: text, masked text for a sensitive one, or one of a list.
 */
class FieldPrompt extends TsSnippet {
  /** The base-file function that makes the prompt. */
  ask: 'askText' | 'askSecret' | 'askEnum'
  question: string
  choices: string[]

  constructor({ context, destinationPath, kind, question, choices }: FieldPromptArgs) {
    super({ context })

    this.ask = match(kind)
      .returnType<FieldPrompt['ask']>()
      .with('text', () => 'askText')
      .with('secret', () => 'askSecret')
      .with('enum', () => 'askEnum')
      .exhaustive()
    this.question = question
    this.choices = choices

    this.register({ imports: { [LIB_BODY]: [this.ask] }, destinationPath })
  }

  override toString(): string {
    return this.ask === 'askEnum'
      ? `askEnum(${toStringLiteral(this.question)}, ${JSON.stringify(this.choices)})`
      : `${this.ask}(${toStringLiteral(this.question)})`
  }
}

/** Arguments for {@link BodyOptionCall}. */
type BodyOptionCallArgs = {
  context: GenerateContextType
  /** The option's long name, or the positional's name. */
  cliName: string
  source: ValueSource
}

/** `bodyOption('name', options.name)`: one property of the body, with where the command line gives it. */
class BodyOptionCall extends TsSnippet {
  cliName: string
  source: ValueSource

  constructor({ context, cliName, source }: BodyOptionCallArgs) {
    super({ context })

    this.cliName = cliName
    this.source = source
  }

  override toString(): string {
    return `bodyOption(${toStringLiteral(this.cliName)}, ${this.source})`
  }
}

/** A property of the body, with the marks it has so far. */
type BodyField = BodyOptionCall | MarkedField | AskedField

/** Arguments for {@link MarkedField}. */
type MarkedFieldArgs = {
  context: GenerateContextType
  /** The base-file function that marks the field. */
  mark: 'requiredField' | 'fileField'
  field: BodyField
}

/** `requiredField(<field>)`, `fileField(<field>)`: a field that the API requires, or whose value is the path of a file. */
class MarkedField extends TsSnippet {
  mark: 'requiredField' | 'fileField'
  field: BodyField

  constructor({ context, mark, field }: MarkedFieldArgs) {
    super({ context })

    this.mark = mark
    this.field = field
  }

  override toString(): string {
    return `${this.mark}(${this.field})`
  }
}

/** Arguments for {@link AskedField}. */
type AskedFieldArgs = {
  context: GenerateContextType
  field: BodyField
  prompt: FieldPrompt
}

/** `askedField(<field>, askText('The name.'))`: a field that the CLI asks for when it is missing. */
class AskedField extends TsSnippet {
  field: BodyField
  prompt: FieldPrompt

  constructor({ context, field, prompt }: AskedFieldArgs) {
    super({ context })

    this.field = field
    this.prompt = prompt
  }

  override toString(): string {
    return `askedField(${this.field}, ${this.prompt})`
  }
}

/** Arguments for {@link BodyFieldOption}. */
type BodyFieldOptionArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The option's long name, or the positional's name. */
  cliName: string
  source: ValueSource
  /** Whether the API requires the value. */
  required: boolean
  prompt: Maybe<FieldPrompt>
  /** Whether the value is the path of a file to send. */
  file: boolean
}

/**
 * `askedField(requiredField(bodyOption('name', options.name)), askText('The name.'))`:
 * one property of the body that the command line gives (spec R17), with
 * what the body base file needs to know about it.
 */
class BodyFieldOption extends TsSnippet {
  /** The option, inside each mark that applies: required, then asked, then file. */
  field: BodyField

  constructor({ context, destinationPath, cliName, source, required, prompt, file }: BodyFieldOptionArgs) {
    super({ context })

    const option = new BodyOptionCall({ context, cliName, source })
    const needed = required ? new MarkedField({ context, mark: 'requiredField', field: option }) : option
    const asked = prompt
      .map((given): BodyField => new AskedField({ context, field: needed, prompt: given }))
      .valueOr(needed)

    this.field = file ? new MarkedField({ context, mark: 'fileField', field: asked }) : asked

    const marks = [
      ...(required ? ['requiredField'] : []),
      ...(prompt.isNothing() ? [] : ['askedField']),
      ...(file ? ['fileField'] : []),
    ]

    this.register({ imports: { [LIB_BODY]: ['bodyOption', ...marks] }, destinationPath })
  }

  override toString(): string {
    return `${this.field}`
  }
}

/** Arguments for {@link BodyFieldGroup}. */
type BodyFieldGroupArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The object: a property that is flattened. */
  property: PropertyOptions
  /** The command's positionals, in their order on the command line. */
  positionals: CliArgument[]
}

/** `bodyGroup('location', {lat: ..., long: ...})`: an object in the body whose properties have options. */
class BodyFieldGroup extends TsSnippet {
  /** The words that its options share, for cf's message when one is missing: `location`. */
  name: string
  fields: BodyFields

  constructor({ context, destinationPath, property, positionals }: BodyFieldGroupArgs) {
    super({ context })

    // The options directly in the object name it. With none, no message needs the name.
    this.name =
      property.children.flatMap(({ field }) => field.map(({ group }) => [group.valueOr('')]).valueOr([])).at(0) ?? ''
    this.fields = new BodyFields({ context, destinationPath, properties: property.children, positionals })

    this.register({ imports: { [LIB_BODY]: ['bodyGroup'] }, destinationPath })
  }

  override toString(): string {
    return `bodyGroup(${toStringLiteral(this.name)}, {${this.fields}})`
  }
}

/** Arguments for {@link BodyFields}. */
type BodyFieldsArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The properties of the body, or of one object in it. */
  properties: PropertyOptions[]
  /** The command's positionals, in their order on the command line. */
  positionals: CliArgument[]
}

/**
 * `name: bodyOption(...), location: bodyGroup('location', {...})`: the
 * options of a body, in the body's own shape (spec R17). Each property has
 * its option, its positional (spec R17d), or its object of options. A
 * property with none of them is not here. The owner writes the braces.
 */
class BodyFields extends TsSnippet {
  entries: List<ObjectEntry<BodyFieldOption | BodyFieldGroup>>

  constructor({ context, destinationPath, properties, positionals }: BodyFieldsArgs) {
    super({ context })

    const held = properties.filter(({ fields }) => fields.length > 0)
    const isPositional = ({ field, option }: PropertyOptions): boolean => !field.isNothing() && option.isNothing()

    // The options and the objects come first, then the positionals.
    this.entries = new List([...held.filter((property) => !isPositional(property)), ...held.filter(isPositional)].map(
      (property) => {
        const fromOption = property.option.map((option) =>
          new BodyFieldOption({
            context,
            destinationPath,
            cliName: option.cliName,
            source: new ValueSource({ context, source: { from: 'option', cliName: option.cliName } }),
            required: option.field.required,
            prompt: option.promptKind.map((kind) =>
              new FieldPrompt({
                context,
                destinationPath,
                kind,
                question: `${option.field.description}`,
                choices: option.value.choices ?? [],
              })
            ),
            // An option that reads the file itself (`fromFile`) gives its content, not a path.
            file: option.field.fromFile.isNothing() && option.field.file,
          })
        )
        // Spec R17d: a body positional's value is the argument at its place.
        const fromPositional = property.field.map((field) =>
          new BodyFieldOption({
            context,
            destinationPath,
            cliName: field.name.kebab,
            source: new ValueSource({
              context,
              source: { from: 'positional', index: positionals.findIndex((positional) => positional.field === field) },
            }),
            required: false,
            prompt: nothing,
            file: false,
          })
        )

        return new ObjectEntry({
          context,
          key: handleKey(property.name),
          value: fromOption.or(fromPositional).valueOrElse(() =>
            new BodyFieldGroup({ context, destinationPath, property, positionals })
          ),
        })
      },
    ))
  }

  override toString(): string {
    return `${this.entries}`
  }
}

/** Arguments for {@link SchemaBodyRead}. */
type SchemaBodyReadArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  inputs: CommandInputs
  /** The body, with the options of its properties. */
  requestBody: CliRequestBody
  /** The schema of the body, as the SDK's request function takes it. */
  schema: OasSchema | OasRef<'schema'>
  required: boolean
  /** The command's identifier: an inline schema has a name made from it. */
  identifier: string
}

/**
 * `await readBody({source: options.body, fields: {...}, schema: newDatabase, dryRun: ...})`:
 * a JSON, form or multipart body, from `--body` or the body options, checked
 * with its gen-zod schema (spec R16, R17, R36). The schema is gen-zod's: an
 * inline one renders beside the command, a `$ref` body is the peer's named
 * model, and only the name lands in this tree.
 */
export class SchemaBodyRead extends TsSnippet {
  /** `readOptionalBody` for a body the operation can go without: with no input, none is sent. */
  reader: 'readBody' | 'readOptionalBody'
  fields: BodyFields
  /** The gen-zod schema of the body. */
  schemaName: string

  constructor({ context, destinationPath, inputs, requestBody, schema, required, identifier }: SchemaBodyReadArgs) {
    super({ context })

    this.reader = required ? 'readBody' : 'readOptionalBody'
    this.fields = new BodyFields({
      context,
      destinationPath,
      properties: requestBody.properties,
      positionals: inputs.positionals,
    })
    // The document's schema of a body is a model. One that the SDK gives in
    // its place has no component, so it gets a name from the command.
    this.schemaName = schema.isRef()
      ? context.insert({ projection: ZodProjection, ref: schema, destinationPath }).toName()
      : context.insert({
        projection: ZodProjection,
        schema,
        name: `${capitalize(identifier)}Body`,
        destinationPath,
      }).toName()

    this.register({ imports: { [LIB_BODY]: [this.reader] }, destinationPath })
  }

  override toString(): string {
    return `await ${this.reader}({source: options.body, fields: {${this.fields}}, schema: ${this.schemaName}, dryRun: options.dryRun === true})`
  }
}

/** Arguments for {@link RawBodyRead}. */
type RawBodyReadArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  mediaType: string
  required: boolean
}

/**
 * `await readRawBody({source: options.body, mediaType: 'application/octet-stream'})`:
 * a raw body, from a file or stdin, as bytes (spec R19). There is no schema
 * to check.
 */
export class RawBodyRead extends TsSnippet {
  /** `readOptionalRawBody` for a body the operation can go without. */
  reader: 'readRawBody' | 'readOptionalRawBody'
  mediaType: string

  constructor({ context, destinationPath, mediaType, required }: RawBodyReadArgs) {
    super({ context })

    this.reader = required ? 'readRawBody' : 'readOptionalRawBody'
    this.mediaType = mediaType

    this.register({ imports: { [LIB_BODY]: [this.reader] }, destinationPath })
  }

  override toString(): string {
    return `await ${this.reader}({source: options.body, mediaType: ${toStringLiteral(this.mediaType)}})`
  }
}
