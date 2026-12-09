import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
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

/**
 * What the document says about the keys of an object that are not its
 * properties.
 */
export class PhpDtoMapValues {
  /** The schema of each value. `additionalProperties` that is a boolean, and none, say nothing. */
  schema: OasSchema | OasRef<'schema'> | undefined
  /** Whether the document says that the object has such keys: `true`, or a schema. */
  isDeclared: boolean

  constructor({ additionalProperties }: OasObject) {
    this.schema = typeof additionalProperties === 'object'
      ? additionalProperties
      : undefined

    this.isDeclared = additionalProperties === true || this.schema !== undefined
  }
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
  scalar = undefined
  objectProperties = null
  recordProperties: { value: PhpDtoValue | 'true' }
  modifiers: Modifiers
  values: PhpDtoValue | undefined
  annotation: PhpDtoNullable
  doc: PhpDtoNullable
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

    const { schema } = new PhpDtoMapValues(objectSchema)

    this.values = schema === undefined ? undefined : toPhpDtoValue({
      context,
      destinationPath,
      schema,
      required: true,
      expression: new PhpVariable(ITEM),
      inPlace,
    })

    this.recordProperties = { value: this.values ?? 'true' }

    this.doc = new PhpDtoNullable({
      type: new PhpDocMap(this.values?.doc ?? this.values),
      modifiers,
      union: true,
    })

    this.read = this.values === undefined
      ? new PhpDtoPlainRead({ expression, modifiers })
      : new PhpDtoItemsRead({
        expression,
        items: this.values,
        modifiers,
        list: false,
      })

    this.write = new PhpDtoMapWrite({ output, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
