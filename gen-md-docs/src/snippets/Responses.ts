import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasResponse } from '@skmtc/core/OasResponse'
import type { OasHeader } from '@skmtc/core/OasHeader'
import type { OasLink } from '@skmtc/core/OasLink'
import type { OasRef } from '@skmtc/core/OasRef'
import { List } from '@skmtc/core/List'
import { nothing, Present } from '@skmtc/core/Nothing'
import { StackTrail } from '@skmtc/core/StackTrail'
import { Bullet } from './Bullet.ts'
import { Name, Schema, DocumentSchema, DescriptionClause, Heading, InlineCode, UnresolvedMarker, safeResolve } from '@skmtc/gen-md-types'
import { toExampleBlock, type InlineExample, type JsonExample } from './Example.ts'
import { MediaTypes } from './MediaTypes.ts'
import { toExample } from '../toExample.ts'
import { toContent } from '../toContent.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ResponsesArgs = {
  context: GenerateContextType
  /** The operation's responses: at least one. */
  responses: Record<string, OasResponse | OasRef<'response'>>
  /** The document the responses are written in. */
  destinationPath: WorkspacePath
}

/**
 * Renders every response of an operation — one `### ` + status-code block per
 * code, with its description, schema and a collated example. Documenting the
 * error responses (their status codes and schemas), not just the success one,
 * is the highest-value content for an agent generating request and error
 * handling. Its owner writes it only when the operation declares a response.
 */
export class Responses extends SnippetBase {
  blocks: List<Heading | ResponseEntry | UnresolvedResponseEntry>

  constructor({ context, responses, destinationPath }: ResponsesArgs) {
    super({ context })

    this.blocks = new List<Heading | ResponseEntry | UnresolvedResponseEntry>(
      [
        new Heading({ context, level: 2, text: 'Responses' }),
        ...Object.entries(responses).map(([code, response]) =>
          safeResolve(response)
            .map(response => new ResponseEntry({ context, code, response, destinationPath }))
            .valueOrElse(() => new UnresolvedResponseEntry({ context, code }))
        )
      ],
      '\n\n'
    )
  }

  override toString(): string {
    return `${this.blocks}`
  }
}

type ResponseEntryArgs = {
  context: GenerateContextType
  code: string
  response: OasResponse
  destinationPath: WorkspacePath
}

/** One block of a {@link ResponseEntry}. */
type ResponseBlock =
  | Heading
  | MediaTypes
  | DocumentSchema
  | LabeledList<Header | UnresolvedEntry>
  | LabeledList<Link | UnresolvedEntry>
  | JsonExample
  | InlineExample

/**
 * One response: `### ` + status and an em-dash description, then each block it
 * has — its media types, its schema, its headers, its links and an example.
 */
class ResponseEntry extends SnippetBase {
  blocks: List<ResponseBlock>

  constructor({ context, code, response, destinationPath }: ResponseEntryArgs) {
    const content = toContent(response.content)

    super({
      context,
      stackTrail: content.schema.map(({ stackTrail }) => stackTrail.clone()).valueOrElse(StackTrail.empty)
    })

    const { description } = response
    const headers = Object.entries(response.headers)
    const links = Object.entries(response.links)

    this.blocks = new List<ResponseBlock>(
      [
        new Heading({
          context,
          level: 3,
          text: new List<InlineCode | DescriptionClause>(
            [
              new InlineCode({ context, value: code }),
              description.map(description => new DescriptionClause({ context, description }))
            ],
            ' '
          )
        }),
        content.listedMediaTypes.length > 0
          ? new MediaTypes({ context, mediaTypes: content.listedMediaTypes })
          : nothing,
        content.schema.map(
          schema =>
            new DocumentSchema({
              context,
              schema: new Schema({ context, name: nothing, schema, required: false, description: nothing, note: nothing }),
              documentPath: destinationPath
            })
        ),
        headers.length > 0
          ? new LabeledList({
              context,
              label: 'Headers',
              items: headers.map(([name, header]) =>
                safeResolve(header)
                  .map(header => new Header({ context, name, header, destinationPath }))
                  .valueOrElse(() => new UnresolvedEntry({ context, name }))
              )
            })
          : nothing,
        links.length > 0
          ? new LabeledList({
              context,
              label: 'Links',
              items: links.map(([name, link]) =>
                safeResolve(link)
                  .map(link => new Link({ context, name, link }))
                  .valueOrElse(() => new UnresolvedEntry({ context, name }))
              )
            })
          : nothing,
        toExampleBlock({ context, example: content.schema.map(toExample) })
      ],
      '\n\n'
    )
  }

  override toString(): string {
    return `${this.blocks}`
  }
}

type UnresolvedResponseEntryArgs = {
  context: GenerateContextType
  code: string
}

/**
 * A response whose `$ref` names nothing: its status code and the unresolved
 * marker, so a reader can tell it from a code the operation does not document.
 * It has no description, schema or example to show.
 */
class UnresolvedResponseEntry extends SnippetBase {
  heading: Heading

  constructor({ context, code }: UnresolvedResponseEntryArgs) {
    super({ context })

    this.heading = new Heading({
      context,
      level: 3,
      text: new List<InlineCode | UnresolvedMarker>(
        [new InlineCode({ context, value: code }), new UnresolvedMarker({ context })],
        ' '
      )
    })
  }

  override toString(): string {
    return `${this.heading}`
  }
}

type LabeledListArgs<Item> = {
  context: GenerateContextType
  label: string
  /** The items: at least one. */
  items: Item[]
}

/** A bold label over a bullet list: `**Headers**`, then `- …` per item. */
class LabeledList<Item extends SnippetBase> extends SnippetBase {
  label: string
  items: List<Bullet<Item>>

  constructor({ context, label, items }: LabeledListArgs<Item>) {
    super({ context })

    this.label = label
    this.items = new List(
      items.map(item => new Bullet({ context, item })),
      '\n'
    )
  }

  override toString(): string {
    return `**${this.label}**\n\n${this.items}`
  }
}

type UnresolvedEntryArgs = {
  context: GenerateContextType
  name: string
}

/**
 * A response header or link whose `$ref` names nothing: its name and the
 * unresolved marker. It has no schema, target or description to show.
 */
class UnresolvedEntry extends SnippetBase {
  name: Name
  marker: UnresolvedMarker

  constructor({ context, name }: UnresolvedEntryArgs) {
    super({ context })

    this.name = new Name({ context, name })
    this.marker = new UnresolvedMarker({ context })
  }

  override toString(): string {
    return `${this.name} ${this.marker}`
  }
}

type HeaderArgs = {
  context: GenerateContextType
  name: string
  header: OasHeader
  destinationPath: WorkspacePath
}

/** One part of a {@link Header}. */
type HeaderPart = Name | DescriptionClause | DeprecatedNote

/**
 * One response header — its schema (name, type, required, description), or
 * its name and description when it has no schema, then whether it is
 * deprecated. The schema's nested rows are one level below the header's bullet.
 */
class Header extends SnippetBase {
  content: DocumentSchema | List<HeaderPart>

  constructor({ context, name, header, destinationPath }: HeaderArgs) {
    const { schema } = header

    super({
      context,
      stackTrail: schema.map(({ stackTrail }) => stackTrail.clone()).valueOrElse(StackTrail.empty)
    })

    const { description } = header
    const note = header.deprecated ? new Present(new DeprecatedNote({ context })) : nothing

    this.content = schema
      .map(
        schema =>
          new DocumentSchema({
            context,
            schema: new Schema({
              context,
              name: new Present(name),
              schema,
              required: header.required,
              description,
              note,
              depth: 1
            }),
            documentPath: destinationPath
          })
      )
      .valueOrElse(
        () =>
          new List<HeaderPart>(
            [
              new Name({ context, name }),
              description.map(description => new DescriptionClause({ context, description })),
              note
            ],
            ' '
          )
      )
  }

  override toString(): string {
    return `${this.content}`
  }
}

type DeprecatedNoteArgs = {
  context: GenerateContextType
}

/** The note that a header is deprecated: `_(deprecated)_`. */
class DeprecatedNote extends SnippetBase {
  constructor({ context }: DeprecatedNoteArgs) {
    super({ context })
  }

  override toString(): string {
    return '_(deprecated)_'
  }
}

type LinkArgs = {
  context: GenerateContextType
  name: string
  link: OasLink
}

/**
 * One response link — a design-time pointer to another operation: its name,
 * the target operation (`operationId` or `operationRef`) and its description.
 */
class Link extends SnippetBase {
  parts: List<Name | LinkTarget | DescriptionClause>

  constructor({ context, name, link }: LinkArgs) {
    super({ context })

    const target = link.operationId.or(link.operationRef)
    const { description } = link

    this.parts = new List<Name | LinkTarget | DescriptionClause>(
      [
        new Name({ context, name }),
        target.map(target => new LinkTarget({ context, target })),
        description.map(description => new DescriptionClause({ context, description }))
      ],
      ' '
    )
  }

  override toString(): string {
    return `${this.parts}`
  }
}

type LinkTargetArgs = {
  context: GenerateContextType
  /** The target's `operationId` or `operationRef`. */
  target: string
}

/** The operation a link points to: ``→ `getPet` ``. */
class LinkTarget extends SnippetBase {
  target: InlineCode

  constructor({ context, target }: LinkTargetArgs) {
    super({ context })

    this.target = new InlineCode({ context, value: target })
  }

  override toString(): string {
    return `→ ${this.target}`
  }
}
