import { GoSnippet } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type GoJsonUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  members: (OasSchema | OasRef<'schema'>)[]
  schema: OasSchema | OasRef<'schema'>
  discriminator: Maybe<OasDiscriminator>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `json.RawMessage`, the JSON of the value as
 * the API sent it.
 *
 * Go has no type that is one of several types. The caller reads the
 * value into the member it expects, with `json.Unmarshal`, and writes one
 * with `json.Marshal`. `any` would lose the member's type: it reads an
 * object into a `map[string]any`.
 *
 * A `json.RawMessage` can be `nil`, so it is never a pointer. The members
 * are not rendered: the type does not name them.
 */
export class GoJsonUnion extends GoSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: Maybe<string>
  modifiers: Modifiers

  constructor(
    { context, generatorKey, destinationPath, discriminator, modifiers, schema }:
      GoJsonUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = discriminator
      .map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    this.register({ imports: ['encoding/json'], destinationPath })
  }

  override toString(): string {
    return 'json.RawMessage'
  }
}
