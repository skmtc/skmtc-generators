import type { OasDocument } from '@skmtc/core/OasDocument'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { OasString } from '@skmtc/core/OasString'
import { OasUnion } from '@skmtc/core/OasUnion'
import { isDefaultRefPath } from '@skmtc/core/refFns'

/** One member of a sealed union: its model, and its value of the discriminator. */
export type SealedVariant = {
  ref: OasRef<'schema'>
  /** The value of the discriminator that says the JSON is this member: `cat`. */
  value: string
}

/** What a model that is a member of sealed unions needs from them. */
export type SealedMembership = {
  /** The name of the schema of each union, in the order of the document. */
  unionNames: string[]
  /** The property that is the discriminator: `kind`. */
  key: string
  /** The value of the discriminator for the model: `cat`. */
  value: string
}

/**
 * The values that a member of a union allows for the discriminator: the
 * enum of the property `key` of the object.
 */
class DiscriminatorValues {
  values: string[]

  constructor(member: OasSchema | OasRef<'schema'>, key: string) {
    const object = member.resolve()

    const property = object instanceof OasObject
      ? object.properties[key]?.resolve()
      : undefined

    this.values = property instanceof OasString
      ? property.enums
        .map((values: (string | null)[]) => values.filter((value) => value !== null))
        .valueOr([])
      : []
  }
}

/**
 * What the document says about one member of a union with a
 * discriminator.
 *
 * A member is a variant of a sealed interface when it is a `$ref` to a
 * component, so it has a record in a file of its own, and it allows one
 * value for the discriminator, which Jackson writes for the record.
 */
class UnionMember {
  /** The member as a variant: one item, or none. */
  variants: SealedVariant[]

  constructor(member: OasSchema | OasRef<'schema'>, key: string) {
    const { values } = new DiscriminatorValues(member, key)

    const isComponent = member.isRef() &&
      isDefaultRefPath({ refPath: member.refPath, refType: 'schema' })

    this.variants = isComponent && values.length === 1
      ? [{ ref: member, value: values[0] }]
      : []
  }
}

/**
 * What the document says about one union that decides if it is a sealed
 * interface: the discriminator alone picks the member of a value
 * (`isDiscriminable` of core), and each member is a variant.
 */
export class SealedUnion {
  /** The property that is the discriminator. */
  key: string
  variants: SealedVariant[]
  isSealed: boolean

  constructor(union: OasUnion) {
    this.key = union.discriminator.map(({ propertyName }) => propertyName).valueOr('')

    this.variants = union.isDiscriminable()
      ? union.members.flatMap((member) =>
        new UnionMember(member, this.key).variants
      )
      : []

    this.isSealed = this.variants.length > 0 &&
      this.variants.length === union.members.length
  }
}

/**
 * The sealed unions of a document, and the models that implement them.
 *
 * Java declares the interface of a record in the record. A model can be
 * built before the union that names it, so this reads each union of the
 * document once, and a model then asks for its unions by its own name.
 *
 * A model implements the interface of each sealed union that names it.
 * Jackson writes one discriminator for a record, so all of them have the
 * same key: a later union with another key for a member of an earlier
 * one is not sealed. The value is the same too, because it comes from the
 * property of the member.
 */
export class SealedUnions {
  /** Each sealed union, by the name of its schema. */
  unions: Map<string, SealedUnion> = new Map()
  /** The unions of each member, by the name of the schema of the member. */
  memberships: Map<string, SealedMembership> = new Map()

  constructor(document: OasDocument) {
    Object.entries(document.components.schemas)
      .flatMap(([unionName, schema]) =>
        schema instanceof OasUnion
          ? [{ unionName, union: new SealedUnion(schema) }]
          : []
      )
      .filter(({ union }) => union.isSealed)
      // In the order of the document: each union reads the members that
      // the unions before it have.
      .forEach(({ unionName, union }) => {
        const { key, variants } = union

        const memberships = variants.map(({ ref, value }) => ({
          refName: ref.refName,
          earlier: this.memberships.get(ref.refName) ?? { unionNames: [], key, value },
        }))

        if (memberships.some(({ earlier }) => earlier.key !== key)) {
          return
        }

        this.unions.set(unionName, union)

        memberships.forEach(({ refName, earlier }) =>
          this.memberships.set(refName, {
            ...earlier,
            unionNames: [...earlier.unionNames, unionName],
          })
        )
      })
  }
}
