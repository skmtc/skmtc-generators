import { KtSnippet } from '@skmtc/lang-kotlin'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toKotlinValue } from './Kotlin.ts'
import { applyModifiers } from './modifiers.ts'
import { JACKSON_DATABIND_PACKAGE } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type KotlinUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  members: (OasSchema | OasRef<'schema'>)[]
  /** The originating union schema node — for fine-grained attribution. */
  schema: OasSchema | OasRef<'schema'>
  discriminator: Maybe<OasDiscriminator>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class KotlinUnion extends KtSnippet {
  type = 'union' as const
  members: TypeSystemValue[]
  /** The name of the property that tells the members apart. */
  discriminator: Maybe<string>
  modifiers: Modifiers

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      members,
      discriminator,
      modifiers,
      schema,
    }: KotlinUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    // The TypeSystem contract walk: each member renders through the
    // router, which inserts its model and registers its import.
    this.members = members.map((member) =>
      toKotlinValue({
        destinationPath,
        schema: member,
        required: true,
        context,
      })
    )

    this.register({
      imports: { [JACKSON_DATABIND_PACKAGE]: ['JsonNode'] },
      destinationPath,
    })
  }

  override toString(): string {
    // SLOT(union): Kotlin has no anonymous union type. A QUALIFYING
    // union becomes a named `sealed interface` through the shape dispatch
    // (the projection's branch), and from core 0.72 each union of the
    // document is a model, so a type position holds its NAME. What
    // reaches here is the value of a non-qualifying union model
    // (undiscriminated or heterogeneous), whose wire type is Jackson's
    // `JsonNode`: deliberately bound, and an API rather than an `Any` cast.
    return applyModifiers('JsonNode', this.modifiers)
  }
}
