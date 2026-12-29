import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { OasString } from '@skmtc/core/OasString'
import { StringEnum } from './StringEnum.ts'

type DiscriminatorValuesArgs = {
  discriminator: OasDiscriminator
  members: (OasSchema | OasRef<'schema'>)[]
}

/**
 * The values of the discriminator that name each member of a union. They
 * come from the first of these that gives one:
 *
 * 1. the keys of `mapping` that point at the member;
 * 2. the values that only this member allows for the property
 *    (`kind: { enum: ['topper'] }`). A value that two members allow does not
 *    say which one it is;
 * 3. the name of the schema of the member, as OpenAPI has it.
 *
 * A value names one member: the first, where two members are one schema.
 */
export class DiscriminatorValues {
  /** The values of each member, in the order of the members. */
  byMember: string[][]

  constructor({ discriminator, members }: DiscriminatorValuesArgs) {
    const tags = members.map((member) => new MemberTag({ discriminator, member }))
    const claimed = tags.flatMap(({ mapped, allowed }) => mapped.length > 0 ? mapped : allowed)

    this.byMember = tags
      .map(({ mapped, allowed, names }) => {
        const own = allowed.filter((value) => claimed.filter((other) => other === value).length === 1)

        return [mapped, own].find((values) => values.length > 0) ?? names
      })
      .map((values, index, all) => {
        const earlier = all.slice(0, index).flat()

        return values.filter((value) => !earlier.includes(value))
      })
  }
}

type MemberTagArgs = {
  discriminator: OasDiscriminator
  member: OasSchema | OasRef<'schema'>
}

/** What the document says about the discriminator of one member. */
class MemberTag {
  mapped: string[]
  allowed: string[]
  names: string[]

  constructor({ discriminator, member }: MemberTagArgs) {
    this.names = member.isRef() ? [member.refName] : []

    this.mapped = Object.entries(discriminator.mapping ?? {})
      // Some documents write an object as the target. As text it names no member.
      .filter(([, target]) =>
        this.names.some((name) => target === name || `${target}`.endsWith(`/${name}`))
      )
      .map(([value]) => value)

    const target = member.resolve()

    const property = target instanceof OasObject
      ? target.properties[discriminator.propertyName]?.resolve()
      : undefined

    this.allowed = property instanceof OasString ? new StringEnum(property).values : []
  }
}
