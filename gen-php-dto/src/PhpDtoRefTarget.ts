import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toModelName, toRefPointer } from '@skmtc/core/refFns'
import type { PhpIdentifierType } from '@skmtc/lang-php/PhpIdentifier'
import { PhpName } from '@skmtc/lang-php/PhpName'
import { toPhpDtoDeclarationValue } from './base.ts'

type PhpDtoRefTargetArgs = {
  context: GenerateContextType
  ref: OasRef<'schema'>
  /** What the place of the `$ref` says. */
  modifiers: Modifiers
}

/**
 * What the document says about the target of a `$ref`: the kind of its
 * declaration, whether a value of it can be `null`, and what the router
 * renders in place of a `$ref` to a target with no declaration.
 */
export class PhpDtoRefTarget {
  /** The kind of the declaration of the target, or `undefined` when it has none. */
  identifierType: PhpIdentifierType | undefined
  /** The modifiers of the place, with the `nullable` of the target. */
  modifiers: Modifiers
  /**
   * What the router gets in place of the `$ref`: the target, and the name
   * of the component for an inline object of it, so each place that refers
   * to the component gets one class.
   */
  args: {
    schema: OasSchema | OasRef<'schema'>
    inlineName: PhpName
    nullable: boolean
  }

  constructor({ context, ref, modifiers }: PhpDtoRefTargetArgs) {
    const schema = context.resolveSchemaRefOnce(ref)
    const { identifierType, isNullable } = toPhpDtoDeclarationValue(schema)
    const nullable = modifiers.nullable === true || isNullable

    const place = ref.stackTrail.toSchemaPointer()
    const pointer = toRefPointer(ref)

    // A `$ref` inside its own target, to a target that is written in
    // place: the type would hold itself with no end.
    if (identifierType === undefined && `${place}/`.startsWith(`${pointer}/`)) {
      throw new Error(
        `${place} refers to ${pointer}, which holds it, and ${pointer} has no PHP declaration: PHP has no name for an array or a map that holds itself. Make ${pointer} an object with properties, in the document or with an overlay.`,
      )
    }

    this.identifierType = identifierType
    this.modifiers = { ...modifiers, nullable }
    this.args = { schema, nullable, inlineName: new PhpName(toModelName(ref)) }
  }
}
