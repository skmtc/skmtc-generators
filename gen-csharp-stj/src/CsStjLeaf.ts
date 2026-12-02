import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { CsAliasTarget } from '@skmtc/lang-csharp/CsAliasTarget'
import { CsQualifiedName } from '@skmtc/lang-csharp/CsQualifiedName'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import type { LeafType } from './base.ts'
import { CsStjOptional } from './CsStjOptional.ts'

/**
 * Where a schema renders, and the name of the type that a declaration
 * declares. C# writes a schema in two ways:
 *
 * - where a type is written (a property, a type argument), it is the
 *   short name of the type, with `?` where the value can be absent;
 * - where it is declared, it is all that follows the head of the
 *   declaration: the body of a record, the base of a class, or the target
 *   of an alias with its namespace.
 */
export type Position = { declares: string } | undefined

type CsStjLeafArgs = {
  context: GenerateContextType
  destinationPath: string
  leaf: LeafType
  modifiers: Modifiers
  position: Position
}

/**
 * A type with no type of its own inside it, in either position. It is
 * the one place that chooses between the two forms:
 *
 * - `Guid?` in a property, with `using System;` in the file;
 * - `System.Guid;` as the target of an alias. C# reads the target of an
 *   alias with no `using`, so the name has its namespace.
 */
export class CsStjLeaf extends CsSnippet {
  form: CsStjWrittenLeaf | CsAliasTarget

  constructor(
    { context, destinationPath, leaf, modifiers, position }: CsStjLeafArgs,
  ) {
    super({ context })

    this.form = position === undefined
      ? new CsStjWrittenLeaf({ context, destinationPath, leaf, modifiers })
      : new CsAliasTarget(new CsQualifiedName(leaf))
  }

  override toString(): string {
    return `${this.form}`
  }
}

type CsStjWrittenLeafArgs = {
  context: GenerateContextType
  destinationPath: string
  leaf: LeafType
  modifiers: Modifiers
}

/** A leaf type where a type is written: its short name, and the `using` of its namespace. */
class CsStjWrittenLeaf extends CsSnippet {
  type: CsStjOptional

  constructor(
    { context, destinationPath, leaf, modifiers }: CsStjWrittenLeafArgs,
  ) {
    super({ context })

    this.type = new CsStjOptional({ type: leaf.name, modifiers })

    this.register({ imports: [leaf.namespace], destinationPath })
  }

  override toString(): string {
    return `${this.type}`
  }
}
