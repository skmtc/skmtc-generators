import { toModelRef } from '@skmtc/core/ModelDriver'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import { ScalaCirceProjection } from './ScalaCirceProjection.ts'
import { scalaCirceEntry } from './mod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalaCirceRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where a type is written: the name of the model, or an `Option`
 * of it where the value can be absent.
 *
 * A case class can hold itself, so a reference inside a cycle is written
 * as any other. The files of one folder are one package, so the name
 * needs no import.
 */
export class ScalaCirceRef extends ScalaSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: ScalaCirceOptional

  constructor({ context, ref, destinationPath, modifiers }: ScalaCirceRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: scalaCirceEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    // A cache hit reuses the model, and a miss builds it. A reference
    // back to a model that is being built comes out `suspended`, with
    // its name.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ScalaCirceProjection,
      variant: 'main',
    }).settings.identifier.name

    // A component can say `nullable` itself. A declaration has no place
    // for that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable || ('nullable' in target && target.nullable),
    }

    this.annotation = new ScalaCirceOptional({ type: this.name, modifiers: this.modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type ScalaCirceDeclaredRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where it is declared: a component that is another component.
 * It renders the name of the target, which the alias is a second name
 * of: `type Animal = Pet`.
 */
export class ScalaCirceDeclaredRef extends ScalaSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor(
    { context, ref, destinationPath, modifiers }: ScalaCirceDeclaredRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: scalaCirceEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ScalaCirceProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  override toString(): string {
    return this.name
  }
}
