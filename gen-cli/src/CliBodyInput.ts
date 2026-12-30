import { List as Words } from '@skmtc/core/List'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { match } from 'ts-pattern'
import type { CliRequestBody } from './CliRequestBody.ts'
import type { OptionNames } from './OptionNames.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** How to give a JSON, form or multipart body. */
const STRUCTURED_HELP =
  'The whole body as JSON: inline, @file, or - for stdin. The body options are left out when it is given.'

/** How to give a raw body. */
const RAW_HELP = 'The body: @file, or - for stdin.'

/** Arguments for the body snippets. */
type CliBodyArgs = {
  context: GenerateContextType
  requestBody: CliRequestBody
  /** The long name of each option field, after the clash rules (spec R15). */
  names: OptionNames
}

/** Arguments for {@link CliPartsNote}. */
type CliPartsNoteArgs = {
  context: GenerateContextType
  /** The long names of the options of the form's other parts. At least one. */
  options: string[]
  /** The part that `--body` gives. */
  payload: string
}

/**
 * `With --metadata, it is the value part of a multipart form.`: spec R19a,
 * with a part option, a raw body is one part of a multipart form.
 */
class CliPartsNote extends TsSnippet {
  options: Words<string>
  payload: string

  constructor({ context, options, payload }: CliPartsNoteArgs) {
    super({ context })

    this.options = new Words(options, ' or --')
    this.payload = payload
  }

  override toString(): string {
    return `With --${this.options}, it is the ${this.payload} part of a multipart form.`
  }
}

/** Arguments for {@link CliRawTypeNote}. */
type CliRawTypeNoteArgs = {
  context: GenerateContextType
  /** The raw media type next to the default one. */
  mediaType: string
}

/** How `--body` is read with the raw media type of a body that has one beside its default type. */
class CliRawTypeNote extends TsSnippet {
  mediaType: string

  constructor({ context, mediaType }: CliRawTypeNoteArgs) {
    super({ context })

    this.mediaType = mediaType
  }

  override toString(): string {
    return `With --content-type ${this.mediaType}, the body is sent as it is: @file, or - for stdin.`
  }
}

/**
 * `.option('--body <value>', ...)`: the whole body (spec R16). The help tells
 * how to give it, then gives the document's description of the body.
 */
abstract class CliBodyOption extends TsSnippet {
  /** How to give the body, a note when one applies, then the document's description, with a space between them. */
  abstract help: Words<string | CliPartsNote | CliRawTypeNote>

  override toString(): string {
    return `.option('--body <value>', ${JSON.stringify(this.help.toString())})`
  }
}

/** `--body` for a raw body: a file or stdin. */
class CliRawBodyOption extends CliBodyOption {
  help: Words<string | CliPartsNote | CliRawTypeNote>

  constructor({ context, requestBody, names }: CliBodyArgs) {
    super({ context })

    const parts = Maybe.fromUndefined(requestBody.parts)
    const note = parts.map(({ payload }) => {
      const options = requestBody.fields
        .filter((field) => field.wireName !== payload)
        .map((field) => names.byField.get(field) ?? field.name.kebab)

      return options.length === 0 ? nothing : new CliPartsNote({ context, options, payload })
    })

    this.help = new Words<string | CliPartsNote | CliRawTypeNote>([RAW_HELP, note, requestBody.description], ' ')
  }
}

/**
 * `--body` for a JSON, form or multipart body. Where the body has a raw
 * media type as well, the help says how `--body` is read with it.
 */
class CliStructuredBodyOption extends CliBodyOption {
  help: Words<string | CliPartsNote | CliRawTypeNote>

  constructor({ context, requestBody }: CliBodyArgs) {
    super({ context })

    const note = Maybe.fromUndefined(requestBody.raw)
      .map(({ mediaType }) => new CliRawTypeNote({ context, mediaType }))

    this.help = new Words<string | CliPartsNote | CliRawTypeNote>([STRUCTURED_HELP, note, requestBody.description], ' ')
  }
}

/** Arguments for {@link CliContentTypeOption}. */
type CliContentTypeOptionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The media types the CLI can send, in declared order. */
  mediaTypes: string[]
  /** The one it sends when the option is not given. */
  defaultMediaType: string
}

/** `--content-type`: the media type of the body, where the body has more than one (spec R20). */
export class CliContentTypeOption extends TsSnippet {
  mediaTypes: string[]
  defaultMediaType: string

  constructor({ context, destinationPath, mediaTypes, defaultMediaType }: CliContentTypeOptionArgs) {
    super({ context })

    this.mediaTypes = mediaTypes
    this.defaultMediaType = defaultMediaType

    // Its own import: a command with no field options registers no `Option` otherwise.
    this.register({ imports: { commander: ['Option'] }, destinationPath })
  }

  override toString(): string {
    return `.addOption(new Option('--content-type <value>', "The media type of the body.").choices(${
      JSON.stringify(this.mediaTypes)
    }).default(${JSON.stringify(this.defaultMediaType)}))`
  }
}

/** Arguments for {@link CliBodyInput}. */
type CliBodyInputArgs = CliBodyArgs & {
  /** The command file. */
  destinationPath: WorkspacePath
}

/**
 * How a command takes its whole body: `--body`, and `--content-type` when
 * there is a choice of media type (spec R16, R20).
 */
export class CliBodyInput extends TsSnippet {
  body: Maybe<CliBodyOption>
  contentType: Maybe<CliContentTypeOption>

  constructor({ context, destinationPath, requestBody, names }: CliBodyInputArgs) {
    super({ context })

    const { mediaTypes, defaultMediaType } = requestBody

    // No option when the operation has no body that the CLI can build.
    this.body = match(defaultMediaType?.kind)
      .returnType<Maybe<CliBodyOption>>()
      .with(undefined, () => nothing)
      .with('raw', () => new CliRawBodyOption({ context, requestBody, names }))
      .otherwise(() => new CliStructuredBodyOption({ context, requestBody, names }))
    // No option when the body has one media type or none.
    this.contentType = Maybe.fromUndefined(defaultMediaType).map((sent) =>
      mediaTypes.length < 2 ? nothing : new CliContentTypeOption({
        context,
        destinationPath,
        mediaTypes: mediaTypes.map(({ mediaType }) => mediaType),
        defaultMediaType: sent.mediaType,
      })
    )
  }

  override toString(): string {
    return `${this.body}
  ${this.contentType}`
  }
}
