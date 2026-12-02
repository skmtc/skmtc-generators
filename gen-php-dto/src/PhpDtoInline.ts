import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { Stringable } from '@skmtc/core/Stringable'
import { findInlineType } from '@skmtc/lang-php/findInlineType'
import { PhpStaticCall } from '@skmtc/lang-php/PhpCall'
import type { PhpIdentifier } from '@skmtc/lang-php/PhpIdentifier'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { FROM, type PhpDtoInlineIdentity } from './base.ts'
import type { PhpDtoClass } from './PhpDtoClass.ts'
import type { PhpDtoEnum } from './PhpDtoEnum.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoDecodedRead } from './PhpDtoRead.ts'

type PhpDtoInlineArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  /** The file that writes the type. */
  destinationPath: string
  /** The name and the file of the declaration. */
  identity: PhpDtoInlineIdentity
  /** The head of the declaration: `final readonly class OrderShipTo`, `enum OrderStatus`. */
  identifier: PhpIdentifier
  /** What follows the head. */
  value: PhpDtoClass | PhpDtoEnum
  /** The place of the inline schema in the document. */
  stackTrail: StackTrail
  modifiers: Modifiers
  /** The value as `json_decode` gave it. */
  expression: Stringable
}

/**
 * An inline schema that PHP declares in a file of its own: the class of an
 * inline object, or the enum of an inline `enum`. Where a type is written,
 * it is the name of that declaration (`?OrderShipTo` where it can be
 * absent).
 *
 * ```php
 * OrderShipTo::from($attributes['shipTo'])
 * ```
 *
 * The declaration is named after its parent (`PhpDtoInlineIdentity`), so
 * each walk of one schema gives one declaration, from any file. A second
 * schema with the same name stops the run (`findInlineType`): a component
 * of that name has the same file.
 */
export class PhpDtoInline extends PhpSnippet {
  annotation: PhpDtoNullable
  read: PhpDtoDecodedRead

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      identity,
      identifier,
      value,
      stackTrail,
      modifiers,
      expression,
    }: PhpDtoInlineArgs,
  ) {
    super({ context, generatorKey, stackTrail: stackTrail.clone() })

    const { name, path } = identity

    findInlineType(context, { name, stackTrail, destinationPath: path }) ??
      this.defineAndRegister({ identifier, value, destinationPath: path })

    this.annotation = new PhpDtoNullable({ type: name, modifiers })

    this.read = new PhpDtoDecodedRead({
      expression,
      modifiers,
      decoded: new PhpStaticCall({
        className: name,
        method: FROM,
        arguments: [expression],
      }),
    })

    this.register({ imports: [{ name, path }], destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
