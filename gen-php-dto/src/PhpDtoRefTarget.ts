import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toRefPointer } from '@skmtc/core/refFns'
import type { PhpIdentifierType } from '@skmtc/lang-php/PhpIdentifier'
import type { PhpName } from '@skmtc/lang-php/PhpName'
import { toModelPhpName, toPhpDtoRefDeclaration } from './base.ts'

type PhpDtoRefTargetArgs = {
  context: GenerateContextType
  ref: OasRef<'schema'>
  /** What the place of the `$ref` says. */
  modifiers: Modifiers
  /** The pointer of each component that is written in place on the way to the `$ref`. */
  inPlace: readonly string[]
}

/**
 * What the document says about the target of a `$ref`: the kind of its
 * declaration, whether a value of it can be `null`, and what the router
 * renders in place of a `$ref` to a target with no declaration.
 *
 * PHP has no second name for a type. So a `$ref` to a component with no
 * declaration (a scalar, an array, a map, a union, another `$ref`) is
 * rendered as the component is. Such a component can refer back to
 * itself, through any number of others: `inCycle` says that this `$ref`
 * closes such a cycle. Only a class has a name that ends a cycle, so the
 * router writes `mixed` there.
 */
export class PhpDtoRefTarget {
  /** The kind of the declaration of the target, or `undefined` when it has none. */
  identifierType: PhpIdentifierType | undefined
  /** The modifiers of the place, with the `nullable` of the target. */
  modifiers: Modifiers
  /** Whether the target is one of the components that hold this `$ref` and are written in place. */
  inCycle: boolean
  /**
   * What the router gets in place of the `$ref`: the target, and the name
   * of the component for an inline object of it, so each place that refers
   * to the component gets one class.
   */
  args: {
    schema: OasSchema | OasRef<'schema'>
    inlineName: PhpName
    nullable: boolean
    inPlace: readonly string[]
  }

  constructor({ context, ref, modifiers, inPlace }: PhpDtoRefTargetArgs) {
    const { identifierType, isNullable } = toPhpDtoRefDeclaration({
      context,
      ref,
    })

    const nullable = modifiers.nullable === true || isNullable
    const pointer = toRefPointer(ref)

    // One step from the `$ref`: the component as the document writes it. A
    // component that is a `$ref` itself goes to the router as one.
    const written = ref.resolveOnce()

    this.identifierType = identifierType
    this.modifiers = { ...modifiers, nullable }
    this.inCycle = inPlace.includes(pointer)

    this.args = {
      schema: written.isRef() && written.hasSiblings()
        ? context.resolveSchemaRefOnce(ref)
        : written,
      nullable,
      inlineName: toModelPhpName(ref),
      inPlace: [...inPlace, pointer],
    }
  }
}
