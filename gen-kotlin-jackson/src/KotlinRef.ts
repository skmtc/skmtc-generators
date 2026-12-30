import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { KtSnippet } from '@skmtc/lang-kotlin'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { RefParts } from '@skmtc/core/refFns'
import { applyModifiers } from './modifiers.ts'
import { KotlinProjection } from './KotlinProjection.ts'
import { toModelShape } from './shape.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type KotlinRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: RefParts
  /** The originating ref schema node — for fine-grained attribution. */
  schema: OasSchema | OasRef<'schema'>
}

/**
 * A $ref. Only the peer's NAME lands in this value tree — the Driver (or
 * the recursion branch) resolves the definition and stitches the
 * cross-file import. Never inline-expand a ref and never hand-write its
 * import. This is what makes `Address`, referenced twice by `Order`, one
 * definition in one file.
 */
export class KotlinRef extends KtSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  terminal: boolean

  constructor(
    { context, ref, destinationPath, modifiers, schema }:
      KotlinRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: 'main',
      }),
      stackTrail: schema.stackTrail.clone(),
    })

    // A reference back to a model whose projection is being constructed
    // comes back `suspended`, so the peer is not constructed again. Any
    // other model is constructed or reused, and `toModelRef` stitches the
    // import (KtFile leaves out a same-package one).
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: KotlinProjection,
      variant: 'main',
    })

    this.name = modelRef.settings.identifier.name

    // A component can say `nullable` itself. A class has no place for
    // that, so each reference to the component says it. The parser makes
    // an inline object or enum a component, with its `nullable`. A type
    // alias says it itself (`typealias Name = String?`), and a second `?`
    // is a warning of the compiler.
    const target = context.resolveSchemaRefOnce(ref)

    const targetNullable = toModelShape(context, ref) !== 'typealias' &&
      'nullable' in target && target.nullable

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable || targetNullable,
    }
    this.terminal = modelRef.suspended
  }

  override toString(): string {
    // SLOT(lazy): Kotlin needs no deferred-reference form. A JVM class
    // may name itself in its own body (`children: List<Category>?`), so a
    // recursive back-reference renders exactly like any other — the
    // `terminal` flag only records that this was a reference back; it does
    // not change the syntax. That is also why SLOT(recursion-annotation) in
    // `KotlinProjection` is empty: there is no circular-inference failure
    // to break.
    return applyModifiers(this.name, this.modifiers)
  }
}
