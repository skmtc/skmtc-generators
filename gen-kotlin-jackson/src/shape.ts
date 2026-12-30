import { isDefaultRefPath, toRefPointer, type RefParts } from '@skmtc/core/refFns'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { KtEntityType } from '@skmtc/lang-kotlin'

type ModelSchema = OasSchema | OasRef<'schema'>

/**
 * Read a model's schema straight from the document. Identity is
 * computed before construction, so it reads the schema without going
 * through the context's model machinery.
 *
 * A leaf module by design — imported by `base.ts` AND by the projection,
 * it must not close a load-time cycle back through either.
 */
export const peekSchema = (
  context: GenerateContextType,
  ref: RefParts,
): ModelSchema | undefined => {
  // A ref that does not point at a component is kept under its whole pointer.
  const target = isDefaultRefPath({ refPath: ref.refPath, refType: 'schema' })
    ? context.document.value.components.schemas[ref.refName]
    : context.document.value.toRefTarget(toRefPointer(ref))

  if (target?.isRef()) {
    return target.isSchemaRef() ? target.resolveOnce() : undefined
  }

  return target?.oasType === 'schema' ? target.resolveOnce() : undefined
}

/**
 * An object with properties → `data class Name(…)`.
 *
 * Presence-tested rather than `schema.type === 'object'`: only the router
 * gets to decide what a schema TYPE renders as (`skmtc/single-dispatch`),
 * and what these two guards actually need is the field that carries the
 * declaration's contents.
 */
export const isDataClassSchema = (schema: ModelSchema): schema is OasObject => {
  return 'properties' in schema && !isEmpty(schema.properties)
}

/** A string with enum members → `enum class Name { … }`. */
export const isEnumClassSchema = (schema: ModelSchema): schema is OasString => {
  if ('properties' in schema || !('enums' in schema)) {
    return false
  }

  // `enums` also appears on numeric schemas; only STRING members can be an
  // `enum class` whose wire form Jackson reads from `@JsonProperty`.
  const enums: readonly unknown[] = schema.enums.valueOr([])

  return enums.length > 0 &&
    enums.every((value) => value === null || typeof value === 'string')
}

/**
 * The sealed-union qualifying predicate (the retired gen-kotlin-kotlinx
 * spec-22 rule, tightened): a union becomes a `sealed interface` iff it is
 * discriminated, has at least two members, every member is a `$ref`, every
 * member's target is an object-with-properties (i.e. dispatches to the
 * data-class shape), and every member keeps at least one parameter AFTER
 * the discriminator property is omitted — `data class X()` is illegal, so
 * a member that is nothing but its tag disqualifies the whole union.
 *
 * Everything that fails stays on the honest wire fallback (`JsonNode`,
 * see `KotlinUnion`). Note core's `OasUnion` merges `oneOf` and `anyOf`,
 * so a discriminated `anyOf` qualifies too — accepted and documented.
 */
export const isSealedUnion = (
  context: GenerateContextType,
  schema: ModelSchema,
): schema is OasUnion => {
  if (!('discriminator' in schema)) {
    return false
  }

  const { discriminator, members } = schema

  if (members.length < 2) {
    return false
  }

  return discriminator
    .map(({ propertyName }) =>
      members.every((member) => isSealedMember({ context, member, propertyName }))
    )
    .valueOr(false)
}

type IsSealedMemberArgs = {
  context: GenerateContextType
  member: ModelSchema
  /** The property that the discriminator names. */
  propertyName: string
}

/** Whether a member of a union is a data class with a property beside the discriminator. */
const isSealedMember = ({ context, member, propertyName }: IsSealedMemberArgs): boolean => {
  if (!member.isRef()) {
    return false
  }

  const target = peekSchema(context, member)

  if (!target || target.isRef() || !isDataClassSchema(target)) {
    return false
  }

  return Object.keys(target.properties).some((key) => key !== propertyName)
}

/**
 * The shape dispatch — ONE deterministic function, read by both
 * `toIdentifierType` (which decides the declaration head) and
 * `KotlinProjection` (which builds the value that follows it), so the
 * kind and the value can never disagree.
 *
 * Everything else — a bare scalar, an untyped object, a union — becomes a
 * `typealias` over a type expression. That is also what routes an EMPTY
 * object away from `data class Name()`, which Kotlin rejects.
 */
export const toModelShape = (
  context: GenerateContextType,
  ref: RefParts,
): KtEntityType => {
  const schema = peekSchema(context, ref)

  if (!schema) {
    return 'typealias'
  }

  if (isDataClassSchema(schema)) {
    return 'data-class'
  }

  if (isEnumClassSchema(schema)) {
    return 'enum-class'
  }

  if (isSealedUnion(context, schema)) {
    return 'sealed-interface'
  }

  return 'typealias'
}
