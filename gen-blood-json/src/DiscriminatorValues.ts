import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { OasString } from '@skmtc/core/OasString'
import { StringEnum } from './StringEnum.ts'

type DiscriminatorValuesArgs = {
  discriminator: OasDiscriminator
  member: OasSchema | OasRef<'schema'>
}

/**
 * What the discriminator says about one member: the values of the property
 * that name it. They come from the first of these that gives one:
 *
 * 1. the keys of `mapping` that point at the member;
 * 2. the values that the member allows for the property itself
 *    (`kind: { enum: ['topper'] }`);
 * 3. the name of the schema of the member, as OpenAPI has it.
 */
export class DiscriminatorValues {
  mapped: string[]
  allowed: string[]
  names: string[]
  values: string[]

  constructor({ discriminator, member }: DiscriminatorValuesArgs) {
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

    this.values = [this.mapped, this.allowed, this.names].find((values) => values.length > 0) ?? []
  }
}
