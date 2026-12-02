import { toModelRef } from '@skmtc/core'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'
import { ErlangJsonProjection } from './ErlangJsonProjection.ts'
import { erlangJsonEntry } from './mod.ts'

type ErlangJsonRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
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
  name: string
  null: ErlangJsonNull

  constructor({ context, ref, destinationPath, modifiers }: ErlangJsonRefArgs) {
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
  }

  override toString(): string {
    return `${this.name}:t()${this.null}`
  }
}

type ErlangJsonRefDecoderArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: OasRef<'schema'>
  /** The variable that holds the JSON value. */
  subject: string
}

/**
 * The code that reads a `$ref`: the `from_json/1` of the model's module.
 *
 * ```erlang
 * address_model:from_json(Value)
 * ```
 */
export class ErlangJsonRefDecoder {
  identity = false as const
  name: string
  subject: string

  constructor(
    { context, destinationPath, ref, subject }: ErlangJsonRefDecoderArgs,
  ) {
    this.subject = subject

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ErlangJsonProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  toString(): string {
    return `${this.name}:from_json(${this.subject})`
  }
}
