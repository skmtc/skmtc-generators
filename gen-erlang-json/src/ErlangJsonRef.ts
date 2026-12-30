import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangRemoteCall } from '@skmtc/lang-erlang/ErlangCall'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { FROM_JSON, TYPE_NAME } from './base.ts'
import { ErlangJsonNull, ErlangJsonNullable } from './ErlangJsonNullable.ts'
import { ErlangJsonProjection } from './ErlangJsonProjection.ts'
import { erlangJsonEntry } from './mod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ErlangJsonRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * A `$ref`: the type of the model, read through its module
 * (`address_model:t()`).
 *
 * A module needs no import to name another module, and a type can name
 * itself or a type that names it back. So a reference inside a cycle is
 * written as any other.
 */
export class ErlangJsonRef extends ErlangSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  /** The module of the model. */
  name: string
  value: ErlangRemoteType
  null: ErlangJsonNull
  decoder: ErlangJsonNullable

  constructor(
    { context, ref, destinationPath, modifiers, subject }: ErlangJsonRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: erlangJsonEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)

    // A cache hit reuses the model, and a miss builds it.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ErlangJsonProjection,
      variant: 'main',
    }).settings.identifier.name

    this.value = new ErlangRemoteType({ module: this.name, name: TYPE_NAME })

    this.decoder = new ErlangJsonNullable({
      subject,
      modifiers,
      decoder: new ErlangJsonRefDecoder({ module: this.name, subject }),
    })
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

type ErlangJsonRefDecoderArgs = {
  /** The module of the model. */
  module: string
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * The code that reads a `$ref`: the `from_json/1` of the model's module.
 *
 * ```erlang
 * address_model:from_json(Value)
 * ```
 */
class ErlangJsonRefDecoder {
  identity = false as const
  call: ErlangRemoteCall

  constructor({ module, subject }: ErlangJsonRefDecoderArgs) {
    this.call = new ErlangRemoteCall({
      module,
      function: FROM_JSON,
      arguments: [subject],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}
