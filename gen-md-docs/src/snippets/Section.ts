import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRequestBody } from '@skmtc/core/OasRequestBody'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { StackTrail } from '@skmtc/core/StackTrail'
import { Schema, DocumentSchema, Description, Heading, InlineCode, UnresolvedMarker, safeResolve } from '@skmtc/gen-md-types'
import { toExampleBlock, type InlineExample, type JsonExample } from './Example.ts'
import { MediaTypes } from './MediaTypes.ts'
import { toExample } from '../toExample.ts'
import { toContent } from '../toContent.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SectionArgs = {
  context: GenerateContextType
  title: string
  schema: Maybe<OasSchema | OasRef<'schema'>>
  description: Maybe<string>
  /** The document the section is written in. */
  destinationPath: WorkspacePath
  /** The media types to list; empty for none or for the plain single `application/json`. */
  mediaTypes: string[]
  required: boolean
}

/** One block of a {@link Section}. */
type SectionBlock = Heading | RequiredNote | Description | MediaTypes | DocumentSchema | JsonExample | InlineExample

/**
 * Renders a titled documentation section, such as a request body — the
 * Markdown counterpart of the docs viewer's `Section`: a level-two heading,
 * then each block the section has, separated by a blank line — whether it is
 * required, its description, its media types, its schema as a {@link Schema},
 * and a collated example. Its owner builds it only when it has a schema or a
 * description.
 */
export class Section extends SnippetBase {
  blocks: List<SectionBlock>

  constructor({ context, title, schema, description, destinationPath, mediaTypes, required }: SectionArgs) {
    super({ context, stackTrail: schema.map(({ stackTrail }) => stackTrail.clone()).valueOrElse(StackTrail.empty) })

    this.blocks = new List<SectionBlock>(
      [
        new Heading({ context, level: 2, text: title }),
        required ? new RequiredNote({ context }) : nothing,
        description.map(description => new Description({ context, description })),
        mediaTypes.length > 0 ? new MediaTypes({ context, mediaTypes }) : nothing,
        schema.map(
          schema =>
            new DocumentSchema({
              context,
              schema: new Schema({ context, name: nothing, schema, required: false, description: nothing, note: nothing }),
              documentPath: destinationPath
            })
        ),
        toExampleBlock({ context, example: schema.map(toExample) })
      ],
      '\n\n'
    )
  }

  override toString(): string {
    return `${this.blocks}`
  }
}

type RequiredNoteArgs = {
  context: GenerateContextType
}

/** The note that a section, such as a request body, is required: `**Required.**`. */
class RequiredNote extends SnippetBase {
  constructor({ context }: RequiredNoteArgs) {
    super({ context })
  }

  override toString(): string {
    return '**Required.**'
  }
}

type UnresolvedSectionArgs = {
  context: GenerateContextType
  title: string
  /** The section's `$ref`, which names nothing. */
  ref: string
}

/**
 * A section whose own `$ref` names nothing, such as a request body: its
 * heading stays, over the `$ref` and the unresolved marker, so a reader can
 * tell it from an operation that documents no such section.
 */
export class UnresolvedSection extends SnippetBase {
  heading: Heading
  ref: InlineCode
  marker: UnresolvedMarker

  constructor({ context, title, ref }: UnresolvedSectionArgs) {
    super({ context })

    this.heading = new Heading({ context, level: 2, text: title })
    this.ref = new InlineCode({ context, value: ref })
    this.marker = new UnresolvedMarker({ context })
  }

  override toString(): string {
    return `${this.heading}\n\n- ${this.ref} ${this.marker}`
  }
}

type ToRequestBodySectionArgs = {
  context: GenerateContextType
  requestBody: Maybe<OasRequestBody | OasRef<'requestBody'>>
  /** The document the section is written in. */
  destinationPath: WorkspacePath
}

/**
 * The request body's section, chosen once: an {@link UnresolvedSection} for a
 * body whose `$ref` names nothing, the body's {@link Section} when it has a
 * schema or a description, and `nothing` for an operation that takes no body.
 */
export const toRequestBodySection = ({
  context,
  requestBody,
  destinationPath
}: ToRequestBodySectionArgs): Maybe<Section | UnresolvedSection> =>
  requestBody.map(requestBody => {
    const resolved = safeResolve(requestBody)
    const unresolved =
      requestBody.isRef() && resolved.isNothing()
        ? new UnresolvedSection({ context, title: 'Request body', ref: requestBody.$ref })
        : nothing

    return resolved
      .map(({ content, description, required }) => {
        const { schema, listedMediaTypes } = toContent(content)

        return schema.isNothing() && description.isNothing()
          ? nothing
          : new Section({
              context,
              title: 'Request body',
              schema,
              description,
              destinationPath,
              mediaTypes: listedMediaTypes,
              required
            })
      })
      .or(unresolved)
  })
