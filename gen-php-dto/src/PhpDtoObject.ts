import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createClass } from '@skmtc/lang-php/createIdentifier'
import { findInlineType } from '@skmtc/lang-php/findInlineType'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import {
  CLASS_MODIFIERS,
  toInlineClassName,
  toInlineClassPath,
} from './base.ts'
import {
  toPhpDtoDocValue,
  toPhpDtoReadValue,
  toPhpDtoTypeValue,
} from './PhpDto.ts'
import { PhpDtoClass } from './PhpDtoClass.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import {
  FROM_ARRAY,
  ITEM,
  PhpDtoDecodeCall,
  PhpDtoDecodedRead,
  PhpDtoItemsRead,
  PhpDtoPlainRead,
} from './PhpDtoRead.ts'

type PhpDtoObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * What the document says about the values of a map. `additionalProperties`
 * that is a boolean, and none, say nothing: `schema` is then `undefined`.
 */
class PhpDtoMapValues {
  schema: OasSchema | OasRef<'schema'> | undefined

  constructor({ additionalProperties }: OasObject) {
    this.schema = typeof additionalProperties === 'object'
      ? additionalProperties
      : undefined
  }
}

/**
 * An object with no properties where a type is written: `array`, or
 * `?array` where it can be absent. A JSON object is a PHP array with
 * string keys. The doc comment says what it holds: see
 * {@link PhpDtoMapDoc}.
 */
export class PhpDtoMap extends PhpSnippet {
  type = 'object' as const
  objectProperties = null
  recordProperties: { value: TypeSystemValue | 'true' }
  modifiers: Modifiers
  annotation: PhpDtoNullable

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      PhpDtoObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'array', modifiers })

    const { schema } = new PhpDtoMapValues(objectSchema)

    this.recordProperties = {
      value: schema === undefined ? 'true' : toPhpDtoTypeValue({
        destinationPath,
        schema,
        required: true,
        context,
      }),
    }
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * An object with no properties in a doc comment: `array<string, int>`, or
 * `array<string, mixed>` when the document says nothing about the values.
 */
export class PhpDtoMapDoc extends PhpSnippet {
  annotation: PhpDtoNullable

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      PhpDtoObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { schema } = new PhpDtoMapValues(objectSchema)

    this.annotation = new PhpDtoNullable({
      type: new PhpDtoMapType(
        schema === undefined ? undefined : toPhpDtoDocValue({
          destinationPath,
          schema,
          required: true,
          context,
        }) ??
          toPhpDtoTypeValue({
            destinationPath,
            schema,
            required: true,
            context,
          }),
      ),
      modifiers,
      union: true,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** The type of a map in a doc comment: `array<string, int>`. */
class PhpDtoMapType {
  value: Stringable

  constructor(value: Stringable = 'mixed') {
    this.value = value
  }

  toString(): string {
    return `array<string, ${this.value}>`
  }
}

type PhpDtoObjectReadArgs = PhpDtoObjectArgs & {
  /** The value as `json_decode` gave it. */
  expression: Stringable
}

/**
 * The read of an object with no properties: the array as it is, or each
 * value read by the rule of its schema.
 */
export class PhpDtoMapRead extends PhpSnippet {
  value: PhpDtoPlainRead | PhpDtoItemsRead

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      expression,
    }: PhpDtoObjectReadArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { schema } = new PhpDtoMapValues(objectSchema)

    this.value = schema === undefined
      ? new PhpDtoPlainRead({ expression, modifiers })
      : new PhpDtoItemsRead({
        expression,
        modifiers,
        item: toPhpDtoReadValue(ITEM)({
          destinationPath,
          schema,
          required: true,
          context,
        }),
      })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type PhpDtoInlineClassArgs = {
  context: GenerateContextType
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An inline object with properties: a class declared in a file of its
 * own. The name comes from where the schema is in the document, so each
 * walk of one schema gives one class, from any file. A second schema with
 * the same name stops the run (`findInlineType`): a component of that
 * name has the same file.
 */
class PhpDtoInlineClass extends PhpSnippet {
  name: string
  properties: Record<string, TypeSystemValue>

  constructor({ context, generatorKey, objectSchema }: PhpDtoInlineClassArgs) {
    super({ context, generatorKey })

    this.name = toInlineClassName(objectSchema.stackTrail)

    const classPath = toInlineClassPath(this.name, context)

    const value = new PhpDtoClass({
      context,
      generatorKey,
      destinationPath: classPath,
      objectSchema,
    })

    this.properties = value.properties

    findInlineType(context, {
      name: this.name,
      stackTrail: objectSchema.stackTrail,
      destinationPath: classPath,
    }) ??
      this.defineAndRegister({
        identifier: createClass(this.name, { modifiers: CLASS_MODIFIERS }),
        value,
        destinationPath: classPath,
      })
  }

  override toString(): string {
    return this.name
  }
}

/**
 * An inline object with properties where a type is written: the name of
 * its class, or `?OrderShipTo` where it can be absent.
 */
export class PhpDtoObject extends PhpSnippet {
  type = 'object' as const
  objectProperties: { properties: Record<string, TypeSystemValue> }
  recordProperties = null
  modifiers: Modifiers
  annotation: PhpDtoNullable

  constructor(
    { context, generatorKey, destinationPath, objectSchema, modifiers }:
      PhpDtoObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const inlineClass = new PhpDtoInlineClass({
      context,
      generatorKey,
      objectSchema,
    })

    this.modifiers = modifiers
    this.objectProperties = { properties: inlineClass.properties }
    this.annotation = new PhpDtoNullable({ type: inlineClass, modifiers })

    this.register({
      imports: [{
        name: inlineClass.name,
        path: toInlineClassPath(inlineClass.name, context),
      }],
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** The read of an inline object with properties: `OrderShipTo::fromArray($data['shipTo'])`. */
export class PhpDtoObjectRead extends PhpSnippet {
  value: PhpDtoDecodedRead

  constructor(
    { context, generatorKey, objectSchema, modifiers, expression }:
      PhpDtoObjectReadArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.value = new PhpDtoDecodedRead({
      expression,
      modifiers,
      decoded: new PhpDtoDecodeCall({
        className:
          new PhpDtoInlineClass({ context, generatorKey, objectSchema }).name,
        method: FROM_ARRAY,
        expression,
      }),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
