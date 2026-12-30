import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemRecord, TypeSystemObjectProperties } from '@skmtc/core/TypeSystem'
import { Group } from '@skmtc/core/Group'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { toAnyStringExceptPattern, toRegExpLiteral, toStringLiteral, TsSnippet } from '@skmtc/lang-typescript'
import type { ArktypeSyntax } from './ArktypeSyntax.ts'
import { ArktypeUnknown } from './ArktypeUnknown.ts'
import { applyValueModifiers } from './applyModifiers.ts'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeObjectArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeObject extends TsSnippet {
  type = 'object' as const
  recordProperties: Maybe<TypeSystemRecord>
  objectProperties: Maybe<TypeSystemObjectProperties>
  modifiers: Modifiers
  // An object is never spellable in arktype's string syntax — `type("{ a:
  // string }")` fails to parse, because that syntax has no object literals.
  syntax: Maybe<ArktypeSyntax> = nothing
  properties: Record<string, ArktypeValue>
  /** The entries of the object literal, in braces: `nothing` for an object with none. */
  literal: Maybe<Group<ArktypeEntry | ArktypeIndexSignature>>
  required: readonly string[]

  constructor({
    context,
    objectSchema,
    modifiers,
    destinationPath,
    generatorKey
  }: ArktypeObjectArgs) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() })

    this.modifiers = modifiers
    this.required = objectSchema.required

    this.properties = Object.fromEntries(
      Object.entries(objectSchema.properties).map(([key, property]) => [
        key,
        // Always `required: true` — a property's optionality is carried by the
        // `key?` spelling below, not by the value.
        toArktypeValue({ schema: property, required: true, destinationPath, context })
      ])
    )

    // A key arktype cannot spell is left out, and a warning names it:
    // spelled as it is, arktype would read another key and reject every
    // object that has the real one.
    const entries = Object.entries(this.properties).map(([key, value]) => {
      const optional = !this.required.includes(key)
      const syntax = toKeySyntax({ key, optional })

      if (syntax === undefined) {
        context.logger.warn(
          `arktype has no key for the ${optional ? 'optional' : 'required'} property ${toStringLiteral(key)}, so it is not checked`
        )

        return nothing
      }

      return new ArktypeEntry({ context, syntax, value })
    })

    const indexSignature = objectSchema.additionalProperties.map(
      schema =>
        new ArktypeIndexSignature({
          context,
          generatorKey,
          destinationPath,
          schema,
          names: Object.keys(this.properties)
        })
    )

    this.literal = Group.from(
      new List<ArktypeEntry | ArktypeIndexSignature>([...entries, indexSignature]),
      '{ ',
      ' }'
    )

    // Set for the core `TypeSystemObject` contract; this generator composes
    // through `literal` instead.
    this.recordProperties = nothing
    this.objectProperties = nothing
  }

  override toString(): string {
    return applyValueModifiers(this.literal.valueOr('{}'), this.modifiers)
  }
}

type ArktypeEntryArgs = {
  context: GenerateContextType
  /** The key as arktype reads it (see `toKeySyntax`), before quoting. */
  syntax: string
  value: ArktypeValue
}

/** One property of an object literal: `"age?": "number"`. */
class ArktypeEntry extends SnippetBase {
  key: string
  value: ArktypeValue

  constructor({ context, syntax, value }: ArktypeEntryArgs) {
    super({ context })

    // Quoted unless the whole key is a bare identifier — `age?` and
    // `user-name` both need quotes. JSON.stringify escapes a `"` or `\`.
    const needsQuotes = /[^a-zA-Z0-9_$]/.test(syntax) || /^\d/.test(syntax)

    this.key = needsQuotes ? JSON.stringify(syntax) : syntax
    this.value = value
  }

  override toString(): string {
    return `${this.key}: ${this.value}`
  }
}

type ArktypeIndexSignatureArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: WorkspacePath
  /** The schema of each value. */
  schema: OasSchema | OasRef<'schema'>
  /** The keys that `properties` names beside it. */
  names: string[]
}

/**
 * The keys that `properties` does not name: `"[string]": "number"`. It
 * composes inside the object literal — unlike `Record<…>`, which only exists
 * in string syntax and so cannot hold an object or a ref.
 */
class ArktypeIndexSignature extends SnippetBase {
  /** The key, quoted for the object literal. */
  key: string
  value: ArktypeValue

  constructor({ context, generatorKey, destinationPath, schema, names }: ArktypeIndexSignatureArgs) {
    super({ context, generatorKey })

    this.value = toArktypeValue({ schema, required: true, destinationPath, context })

    // `additionalProperties` covers only the keys `properties` does not
    // name, but arktype checks a `[string]` index signature against every
    // key: a typed record beside named keys of other types failed to parse
    // ("Intersection at id of string and number results in an unsatisfiable
    // type", #101). Beside named keys, the key is a pattern that is none of
    // them. An untyped record accepts the named keys' values too, so it
    // keeps `[string]`.
    const namedKeys = this.value instanceof ArktypeUnknown ? [] : names

    // Double quotes, like every other arktype definition string. The trap:
    // arktype reads `\\` inside a definition as one `\` (it keeps `\.` and
    // `\/`), so a key holding a backslash, which the pattern escapes as
    // `\\`, would become `\` and stop matching. Each `\\` is doubled once
    // more for arktype.
    this.key = JSON.stringify(
      namedKeys.length === 0
        ? '[string]'
        : `[${toRegExpLiteral(toAnyStringExceptPattern({ names: namedKeys })).replaceAll('\\\\', '\\\\\\\\')}]`
    )
  }

  override toString(): string {
    return `${this.key}: ${this.value}`
  }
}

type ToKeySyntaxArgs = {
  key: string
  optional: boolean
}

/**
 * A property key as arktype reads it in an object definition, or
 * `undefined` when arktype has no spelling for it.
 *
 * The trap: arktype gives some keys a meaning of its own. A trailing `?`
 * marks the key optional, `[…]` is an index signature, and `...` and `+`
 * are a spread and the rule for undeclared keys. A `\` makes each one a
 * plain key: `foo\?`, `\[x]`, `\...`, `\+`. That `\` is also why two kinds
 * of key have no spelling: an optional key that ends in `\` (arktype reads
 * `a\?` as the required key `a?`), and a required key that already starts
 * with that `\` (arktype reads `\[x]` as `[x]`).
 */
// deno-lint-ignore skmtc/complexity -- predates the rule (lint-plugin 0.1.3); split it in its own change
const toKeySyntax = ({ key, optional }: ToKeySyntaxArgs): string | undefined => {
  if (optional) {
    return key.endsWith('\\') ? undefined : `${key}?`
  }

  if (key.endsWith('?')) {
    return `${key.slice(0, -1)}\\?`
  }

  if ((key.startsWith('[') && key.endsWith(']')) || key === '...' || key === '+') {
    return `\\${key}`
  }

  if ((key.startsWith('\\[') && key.endsWith(']')) || key === '\\...' || key === '\\+') {
    return undefined
  }

  return key
}
