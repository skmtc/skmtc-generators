import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasObject } from '@skmtc/core/OasObject'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { Name } from './Name.ts'
import { AliasTypeInfo, TypeInfo, UnresolvedTypeInfo } from './TypeInfo.ts'
import { DescriptionClause } from './Description.ts'
import { toSiteSchema, type SiteSchema } from '../safeResolve.ts'
import { Placement } from '../Placement.ts'

type SchemaArgs = {
  context: GenerateContextType
  /** `nothing` for a row with no name, such as a response body. */
  name: Maybe<string>
  schema: OasSchema | OasRef<'schema'>
  required: boolean
  /** An external description (e.g. a parameter's), used in place of the schema's own when present. */
  description: Maybe<string>
  /** What the row's owner adds at the end of the row, such as the note that a header is deprecated. */
  note: Maybe<Stringable>
  /** The number of bullets that the row is inside: 0 for a row that is no bullet. */
  depth?: number
  /** The keys (`toModelKey`) of the extracted schemas that the row is written inside. */
  open?: ReadonlySet<string>
}

/** One part of a schema's row. */
type SchemaRowPart = Name | TypeInfo | AliasTypeInfo | UnresolvedTypeInfo | Title | DescriptionClause | Stringable

/**
 * Renders one schema node as a Markdown row, then its children's rows in a
 * nested {@link Properties} — the counterpart of the docs viewer's recursive
 * `Schema`. The row is its name, its type annotation, its title and its
 * description, each only when it has one.
 *
 * A `$ref` to a component of the document renders as a leaf by its name,
 * linked to its definition in the "Referenced types" section of the document
 * it is written in. A schema that the parser extracted from this place also
 * reaches this as a `$ref`. It is written here, with its nested rows, as an
 * inline schema is, unless it is a long enum or a cycle comes back to it.
 * {@link Placement} makes the choice for the row.
 *
 * The rows link to types by anchor and depend on no document, so one type's
 * rows serve every document that defines it. A `DocumentSchema` places them in
 * a document and defines the types they link to ({@link Schema.links}) there.
 */
export class Schema extends SnippetBase {
  /** The row, then the children's rows when it has any. */
  lines: List<List<SchemaRowPart> | Properties>
  /** The component schemas the rows link to, in order; a type linked twice is listed twice. */
  links: RefParts[]

  constructor({ context, name, schema, required, description, note, depth = 0, open = new Set() }: SchemaArgs) {
    super({ context, stackTrail: schema.stackTrail.clone() })

    const site = toSiteSchema(schema)
    const placement = new Placement({ schema, open })
    // What the row reads its title and description from: the schema it shows,
    // or, for an alias or a `$ref` that names nothing, the keywords next to the `$ref`.
    const shown = site.type === 'schema' ? site.schema : schema
    const text = description.or(shown.description)
    const expansion = toExpansion(placement)
    const typeInfo = toSiteTypeInfo({ context, placement, required, site })
    const properties =
      expansion.length > 0 ? new Properties({ context, properties: expansion, depth, open: placement.open }) : nothing

    this.links = [...typeInfo.links, ...properties.map(({ links }) => links).valueOr([])]
    this.lines = new List(
      [
        new List<SchemaRowPart>(
          [
            name.map(name => (name === '' ? nothing : new Name({ context, name }))),
            typeInfo,
            shown.title.map(title => new Title({ context, title })),
            text.map(description => new DescriptionClause({ context, description, depth })),
            note
          ],
          ' '
        ),
        properties
      ],
      '\n'
    )
  }

  override toString(): string {
    return `${this.lines}`
  }
}

type TitleArgs = {
  context: GenerateContextType
  title: string
}

/** A schema's title, in italics: `_Pet_`. */
class Title extends SnippetBase {
  title: string

  constructor({ context, title }: TitleArgs) {
    super({ context })

    this.title = title
  }

  override toString(): string {
    return `_${this.title}_`
  }
}

type Property = {
  /** `nothing` for a member of a union, or the items of an array. */
  name: Maybe<string>
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

type PropertiesArgs = {
  context: GenerateContextType
  properties: Property[]
  depth: number
  /** The keys of the extracted schemas that the rows are written inside. */
  open: ReadonlySet<string>
}

/**
 * Renders a container's children as an indented bullet list, one nested
 * {@link Schema} per property — the recursion holder, mirroring
 * gen-typescript's `TsObjectProperties`.
 */
class Properties extends SnippetBase {
  rows: List<PropertyRow>
  /** The component schemas the rows link to. */
  links: RefParts[]

  constructor({ context, properties, depth, open }: PropertiesArgs) {
    super({ context })

    const schemas = properties.map(
      property =>
        new Schema({ context, ...property, description: nothing, note: nothing, depth: depth + 1, open })
    )

    this.links = schemas.flatMap(schema => schema.links)
    this.rows = new List(
      schemas.map(schema => new PropertyRow({ context, depth, schema })),
      '\n'
    )
  }

  override toString(): string {
    return `${this.rows}`
  }
}

type PropertyRowArgs = {
  context: GenerateContextType
  depth: number
  schema: Schema
}

/** One child's bullet, indented to its depth: `  - **id** \`integer\``. */
class PropertyRow extends SnippetBase {
  depth: number
  schema: Schema

  constructor({ context, depth, schema }: PropertyRowArgs) {
    super({ context })

    this.depth = depth
    this.schema = schema
  }

  override toString(): string {
    return `${'  '.repeat(this.depth)}- ${this.schema}`
  }
}

type ToSiteTypeInfoArgs = {
  context: GenerateContextType
  placement: Placement
  required: boolean
  site: SiteSchema
}

/** The type of a row, by what its site shows. Exported for its test. */
export const toSiteTypeInfo = ({
  context,
  placement,
  required,
  site
}: ToSiteTypeInfoArgs): TypeInfo | AliasTypeInfo | UnresolvedTypeInfo => {
  switch (site.type) {
    case 'schema':
      return new TypeInfo({ context, placement, resolved: site.schema, required })
    case 'alias':
      return new AliasTypeInfo({ context, placement, required })
    case 'dangling':
      return new UnresolvedTypeInfo({ context, placement, required })
    default: {
      const _exhaustive: never = site
      throw new Error(`Unhandled schema site type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}

/**
 * The child property specs of a row — an object's own properties, an
 * array's (flattened) item properties, the members of a union or an
 * intersection. A `$ref` that the row links to is a leaf and contributes no
 * inline children; nor does a scalar. The exception is the enum of an array's
 * items, when the row does not link to it: the array's row shows only the
 * array's own facets, so the items get a row for their allowed values.
 */
const toExpansion = ({ target, arrays }: Placement): Property[] => {
  if (target.isRef()) {
    return []
  }

  switch (target.type) {
    case 'object':
      return [...toObjectProperties(target), ...toAdditionalProperties(target)]
    case 'union':
    case 'intersection':
      return target.members.map(member => ({ name: nothing, schema: member, required: false }))
    case 'string':
    case 'number':
    case 'integer':
      return arrays > 0 && !target.enums.isNothing() ? [{ name: nothing, schema: target, required: false }] : []
    case 'boolean':
    case 'unknown':
      return []
    default: {
      const _exhaustive: never = target
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}

const toObjectProperties = (object: OasObject): Property[] =>
  Object.entries(object.properties).flatMap(([name, schema]) =>
    schema.type === 'custom' ? [] : [{ name: new Present(name), schema, required: object.required.includes(name) }]
  )

/**
 * A map's value type, as an `«additional properties»` row. None for a map of
 * any value (`additionalProperties: true`, or an empty schema): there is
 * nothing to show. A schema with no type and a title or a description keeps
 * its row, for that text.
 */
const toAdditionalProperties = (object: OasObject): Property[] =>
  object
    .additionalProperties
    .map(schema => (saysNothing(schema) ? [] : [{ name: new Present('«additional properties»'), schema, required: false }]))
    .valueOr([])

/** True for a schema with no type, no title and no description. */
const saysNothing = (schema: OasSchema | OasRef<'schema'>): boolean =>
  schema.type === 'unknown' && schema.title.isNothing() && schema.description.isNothing()
