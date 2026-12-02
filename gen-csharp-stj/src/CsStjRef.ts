// No own-path export in core: toModelRef.
import { toModelRef } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { CsAliasTarget } from '@skmtc/lang-csharp/CsAliasTarget'
import { CsQualifiedName } from '@skmtc/lang-csharp/CsQualifiedName'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toNamespaceName } from '@skmtc/lang-csharp/toNamespaceName'
import { CsStjOptional } from './CsStjOptional.ts'
import { CsStjProjection } from './CsStjProjection.ts'
import { csStjEntry } from './mod.ts'

type CsStjRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where a type is written: the name of the model, with `?` where
 * the value can be absent.
 *
 * The files of one folder are one namespace, so the name needs no
 * `using`. A record is a reference type, so a model can hold itself.
 */
export class CsStjRef extends CsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: CsStjOptional

  constructor({ context, ref, destinationPath, modifiers }: CsStjRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: csStjEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    // A cache hit reuses the model, and a miss builds it.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: CsStjProjection,
      variant: 'main',
    }).settings.identifier.name

    // A component can say `nullable` itself. A type has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable === true ||
        ('nullable' in target && target.nullable === true),
    }

    this.annotation = new CsStjOptional({
      type: this.name,
      modifiers: this.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A `$ref` where it is declared: a component that is another component.
 * It is the target of an alias, the name of the other model with its
 * namespace: `global using Animal = Petstore.Pet;`.
 *
 * C# reads the target of an alias with no `using`, and does not read
 * another alias there. So this compiles when the other model is a record,
 * an enum or a class.
 */
export class CsStjDeclaredRef extends CsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  value: CsAliasTarget

  constructor({ context, ref, destinationPath, modifiers }: CsStjRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: csStjEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const { identifier, exportPath } = toModelRef({
      context,
      ref,
      destinationPath,
      projection: CsStjProjection,
      variant: 'main',
    }).settings

    this.name = identifier.name

    this.value = new CsAliasTarget(
      new CsQualifiedName({
        namespace: toNamespaceName(exportPath, context.settings),
        name: this.name,
      }),
    )
  }

  override toString(): string {
    return `${this.value}`
  }
}
