import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import { PhpDocMap } from '@skmtc/lang-php/PhpDocType'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { ITEM } from './base.ts'
import { type PhpDtoValue, toPhpDtoValue } from './PhpDto.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import {
  PhpDtoItemsRead,
  PhpDtoMapWrite,
  PhpDtoPlainRead,
} from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

/** The value of each key of a map: the TypeSystemRecord contract that peers read. */
type PhpDtoMapRecord = {
  value: PhpDtoValue
}

/**
 * The keys of an object that are not its properties, where a type is
 * written: `array`, or `?array` where it can be absent. A JSON object is a
 * PHP array with string keys. The doc comment says what it holds:
 * `array<string, int>`, or `array<string, mixed>` when the document says
 * nothing about the values.
 *
 * It is read as it is, or each value is read by the rule of its schema.
 * It is written as an object, so an empty one is `{}` and not `[]`.
 */
export class PhpDtoMap extends PhpSnippet {
  type = 'object' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  objectProperties = nothing
  /** `nothing` when the document gives no schema for the values. */
  recordProperties: Maybe<PhpDtoMapRecord>
  modifiers: Modifiers
  /** `nothing` when the document gives no schema for the values. */
  values: Maybe<PhpDtoValue>
  annotation: PhpDtoNullable
  doc: Present<PhpDtoNullable>
  read: PhpDtoPlainRead | PhpDtoItemsRead
  write: PhpDtoMapWrite

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema,
      modifiers,
      expression,
      output,
      inPlace,
    }: PhpDtoValueArgs<OasObject>,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'array', modifiers })

    this.values = objectSchema.additionalProperties.map((schema) =>
      toPhpDtoValue({
        context,
        destinationPath,
        schema,
        required: true,
        expression: new PhpVariable(ITEM),
        inPlace,
      })
    )

    this.recordProperties = this.values.map((value) => ({ value }))

    this.doc = new Present(
      new PhpDtoNullable({
        type: new PhpDocMap(this.values.map((value) => value.doc.valueOr(value))),
        modifiers,
        union: true,
      }),
    )

    this.read = this.values
      .map((items) =>
        new PhpDtoItemsRead({ expression, items, modifiers, list: false })
      )
      .valueOrElse(() => new PhpDtoPlainRead({ expression, modifiers }))

    this.write = new PhpDtoMapWrite({ output, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
