import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { RefParts } from '@skmtc/core/refFns'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import {
  ArrayConstraints,
  type ConstraintItem,
  Constraints,
  NumberConstraints,
  ObjectConstraints,
  StringConstraints
} from './Constraints.ts'
import { InlineCode, ValueCode } from './InlineCode.ts'
import { UnresolvedMarker } from './Unresolved.ts'
import { ComponentName } from './ComponentName.ts'
import { toSiteSchema } from '../safeResolve.ts'
import type { Placement } from '../Placement.ts'

type TypeLinkArgs = {
  context: GenerateContextType
  name: InlineCode
  /** The anchor of the definition. */
  anchor: string
}

/** A type's name, linked to its definition in the document: `` [`SimpleUser`](#type-simple-user) ``. */
class TypeLink extends SnippetBase {
  name: InlineCode
  anchor: string

  constructor({ context, name, anchor }: TypeLinkArgs) {
    super({ context })

    this.name = name
    this.anchor = anchor
  }

  override toString(): string {
    return `[${this.name}](#${this.anchor})`
  }
}

type TypeNameArgs = {
  context: GenerateContextType
  placement: Placement
}

/**
 * The display type of a row: the {@link ComponentName} of the `$ref` it links
 * to, linked to its definition when it names one
 * (`` [`SimpleUser`](#type-simple-user) ``); otherwise the type of the schema
 * it writes in place, as in `` `string` ``. An array adds `[]` to the name of
 * its items. The link lands on the definition in the same document: the
 * `DocumentSchema` the type is written in defines each type in
 * {@link TypeName.links} there.
 */
export class TypeName extends SnippetBase {
  /** The type's name: a link when it is a `$ref` that names something. */
  name: InlineCode | TypeLink
  /** The `$ref` the type ends in names nothing. */
  unresolved: boolean
  /** The component schemas the type links to: its `$ref`'s, when it names one. */
  links: RefParts[]

  constructor({ context, placement }: TypeNameArgs) {
    super({ context, stackTrail: placement.schema.stackTrail.clone() })

    const { target, arrays } = placement
    const suffix = '[]'.repeat(arrays)

    if (target.isRef()) {
      const component = new ComponentName({ context, ref: target })
      const resolves = toSiteSchema(target).type !== 'dangling'

      const name = new InlineCode({ context, value: `${component.name}${suffix}` })

      this.name = resolves ? new TypeLink({ context, name, anchor: component.anchor }) : name
      this.unresolved = !resolves
      this.links = resolves ? [target] : []
    } else {
      this.name = new InlineCode({ context, value: `${target.type}${suffix}` })
      this.unresolved = false
      this.links = []
    }
  }

  override toString(): string {
    return `${this.name}`
  }
}

type ModifiersArgs = {
  /** `nothing` for a type that has no format. */
  format: Maybe<string>
  nullable?: boolean
  required: boolean
  deprecated?: boolean
  readOnly?: boolean
  writeOnly?: boolean
}

/** A schema's format and flags, space-separated: `date-time nullable required read-only`. */
export class Modifiers extends List<string> {
  constructor({ format, nullable, required, deprecated, readOnly, writeOnly }: ModifiersArgs) {
    super(
      [
        format.map(text => (text === '' ? nothing : text)),
        nullable ? 'nullable' : nothing,
        required ? 'required' : nothing,
        deprecated ? 'deprecated' : nothing,
        readOnly ? 'read-only' : nothing,
        writeOnly ? 'write-only' : nothing
      ],
      ' '
    )
  }
}

type AllowedValuesArgs = {
  context: GenerateContextType
  /** The placement of the row: the values are not on a row whose link has them. */
  placement: Placement
  /** `nothing` for a type that has no allowed values: a union, an intersection, an unknown. */
  enums: Maybe<readonly unknown[]>
}

/**
 * A schema's allowed values as inline code: ``(`active`, `inactive`)``. It is
 * empty for a schema that has none, and on a row that links to a long enum,
 * whose definition has them ({@link Placement.valuesInDefinition}).
 */
export class AllowedValues extends List<Group<InlineCode>> {
  constructor({ context, placement, enums }: AllowedValuesArgs) {
    super([
      placement.valuesInDefinition
        ? nothing
        : Group.from(List.from(enums, value => new ValueCode({ context, value })), '(', ')')
    ])
  }
}

type TypeFacetsArgs = {
  context: GenerateContextType
  placement: Placement
  modifiers: Modifiers
  /** `nothing` for a type that has no allowed values: a union, an intersection, an unknown. */
  enums: Maybe<readonly unknown[]>
  constraints: Constraints
}

/**
 * What a type annotation shows after the type: its modifiers, its
 * {@link AllowedValues} and its {@link Constraints} (`(min length: 3)`), each
 * only when it has any.
 */
export class TypeFacets extends List<Modifiers | AllowedValues | Group<ConstraintItem>> {
  constructor({ context, placement, modifiers, enums, constraints }: TypeFacetsArgs) {
    super(
      [
        modifiers,
        new AllowedValues({ context, placement, enums }),
        Group.from(constraints, '(', ')')
      ],
      ' '
    )
  }
}

type ToTypeFacetsArgs = {
  context: GenerateContextType
  placement: Placement
  schema: OasSchema
  required: boolean
}

/**
 * The facets of a resolved schema, from its own type's fields: one dispatch on
 * the type, so each type reads only the fields it has.
 */
const toTypeFacets = ({ context, placement, schema, required }: ToTypeFacetsArgs): TypeFacets => {
  switch (schema.type) {
    case 'string':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({
          format: schema.format,
          nullable: schema.nullable,
          required,
          deprecated: schema.deprecated,
          readOnly: schema.readOnly,
          writeOnly: schema.writeOnly
        }),
        enums: schema.enums,
        constraints: new StringConstraints({ context, schema })
      })
    case 'number':
    case 'integer':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({
          format: schema.format,
          nullable: schema.nullable,
          required,
          deprecated: schema.deprecated,
          readOnly: schema.readOnly,
          writeOnly: schema.writeOnly
        }),
        enums: schema.enums,
        constraints: new NumberConstraints({ context, schema })
      })
    case 'array':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({
          format: nothing,
          nullable: schema.nullable,
          required,
          deprecated: schema.deprecated,
          readOnly: schema.readOnly,
          writeOnly: schema.writeOnly
        }),
        enums: schema.enums,
        constraints: new ArrayConstraints({ context, schema })
      })
    case 'object':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({
          format: nothing,
          nullable: schema.nullable,
          required,
          deprecated: schema.deprecated,
          readOnly: schema.readOnly,
          writeOnly: schema.writeOnly
        }),
        enums: schema.enums,
        constraints: new ObjectConstraints({ context, schema })
      })
    case 'boolean':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({
          format: nothing,
          nullable: schema.nullable,
          required,
          deprecated: schema.deprecated,
          readOnly: schema.readOnly,
          writeOnly: schema.writeOnly
        }),
        enums: schema.enums,
        constraints: new Constraints({ context, values: [], defaultValue: schema.default })
      })
    case 'union':
    case 'intersection':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({ format: nothing, nullable: schema.nullable, required }),
        enums: nothing,
        constraints: new Constraints({ context, values: [], defaultValue: schema.default })
      })
    case 'unknown':
      return new TypeFacets({
        context,
        placement,
        modifiers: new Modifiers({ format: nothing, nullable: schema.nullable, required }),
        enums: nothing,
        constraints: new Constraints({ context, values: [], defaultValue: nothing })
      })
    default: {
      const _exhaustive: never = schema
      throw new Error(`Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`)
    }
  }
}

type TypeInfoArgs = {
  context: GenerateContextType
  placement: Placement
  /** What the row's schema resolves to. */
  resolved: OasSchema
  required: boolean
}

/**
 * Renders a schema's type annotation — the Markdown counterpart of the docs
 * viewer's `TypeInfo`: the {@link TypeName}, then the {@link TypeFacets} an
 * agent needs to build a valid value, then the unresolved marker when the type
 * ends in a `$ref` that names nothing. Example:
 * `` `string` required (min length: 3, pattern: `^[a-z]+$`) ``.
 */
export class TypeInfo extends SnippetBase {
  annotation: List<TypeName | TypeFacets | UnresolvedMarker>
  /** The component schemas the annotation links to. */
  links: RefParts[]

  constructor({ context, placement, resolved, required }: TypeInfoArgs) {
    super({ context, stackTrail: placement.schema.stackTrail.clone() })

    const typeName = new TypeName({ context, placement })
    const facets = toTypeFacets({ context, placement, schema: resolved, required })

    this.links = typeName.links

    this.annotation = new List([typeName, facets, typeName.unresolved ? new UnresolvedMarker({ context }) : nothing], ' ')
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type UnresolvedTypeInfoArgs = {
  context: GenerateContextType
  /** The placement of a `$ref` that names nothing. */
  placement: Placement
  required: boolean
}

/**
 * The type annotation of a `$ref` that names nothing: its name, `required`
 * when it is, and the unresolved marker. With no schema behind it, it has no
 * facets or link to show. Example: `` `Missing` required (unresolved $ref) ``.
 */
export class UnresolvedTypeInfo extends SnippetBase {
  annotation: List<TypeName | string | UnresolvedMarker>
  /** The component schemas the annotation links to: none, as its `$ref` names nothing. */
  links: RefParts[]

  constructor({ context, placement, required }: UnresolvedTypeInfoArgs) {
    super({ context, stackTrail: placement.schema.stackTrail.clone() })

    const typeName = new TypeName({ context, placement })

    this.links = typeName.links
    this.annotation = new List([typeName, required ? 'required' : nothing, new UnresolvedMarker({ context })], ' ')
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type AliasTypeInfoArgs = {
  context: GenerateContextType
  /** The placement of a `$ref` to a component that is itself a `$ref`. */
  placement: Placement
  required: boolean
}

/**
 * The type annotation of a `$ref` to an alias (a component that is itself a
 * `$ref`): the link to the alias's definition, and `required` when it is. The
 * facets are those of what the alias names, shown in the alias's definition.
 * Example: `` [`AccountId`](#type-account_id) required ``.
 */
export class AliasTypeInfo extends SnippetBase {
  annotation: List<TypeName | string>
  /** The component schemas the annotation links to: the alias. */
  links: RefParts[]

  constructor({ context, placement, required }: AliasTypeInfoArgs) {
    super({ context, stackTrail: placement.schema.stackTrail.clone() })

    const typeName = new TypeName({ context, placement })

    this.links = typeName.links
    this.annotation = new List([typeName, required ? 'required' : nothing], ' ')
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
