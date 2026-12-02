import type { Stringable } from '@skmtc/core/Stringable'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type {
  SchemaToValueFn,
  SchemaType,
  TypeSystemArgs,
} from '@skmtc/core/TypeSystem'
import { GENERATOR_ID, isSupported } from './base.ts'
import { PhpDtoArray, PhpDtoArrayDoc } from './PhpDtoArray.ts'
import { PhpDtoClass } from './PhpDtoClass.ts'
import { PhpDtoEnum } from './PhpDtoEnum.ts'
import {
  PhpDtoMap,
  PhpDtoMapDoc,
  PhpDtoMapRead,
  PhpDtoObject,
  PhpDtoObjectRead,
} from './PhpDtoObject.ts'
import { ITEM, PhpDtoItemsRead, PhpDtoPlainRead } from './PhpDtoRead.ts'
import { PhpDtoRef, PhpDtoRefRead } from './PhpDtoRef.ts'
import {
  PhpDtoBoolean,
  PhpDtoInteger,
  PhpDtoNumber,
  PhpDtoString,
  PhpDtoUnknown,
  PhpDtoVoid,
} from './PhpDtoScalars.ts'
import { PhpDtoUnion } from './PhpDtoUnion.ts'

// PHP writes a schema in four places, and each place has a router. Each
// router is one switch on the type of the schema.
//
// - toPhpDtoTypeValue: the type of a property (`?Address`, `array`).
// - toPhpDtoDocValue: the type in a doc comment, where it says more than
//   the PHP type (`list<OrderItem>`).
// - toPhpDtoReadValue: the code that makes the value from what
//   `json_decode` gave (`Address::fromArray($data['shipTo'])`).
// - toPhpDtoDeclarationValue: what follows the name of a class or an enum.
//
// A `$ref` to a model with no declaration (a scalar, an array, a map, a
// union) is written as its target is: PHP has no second name for a type.

/**
 * The producer of a schema's PHP type, as it is written in a property, a
 * parameter or a result (`string`, `?Address`, `array`).
 *
 * It is exported for generators that write types of their own, such as
 * the parameters of a client method.
 */
export const toPhpDtoTypeValue: SchemaToValueFn = (
  { schema: schemaNode, destinationPath, required, context },
) => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref':
      return isSupported({ ref: schema, context })
        ? new PhpDtoRef({ context, destinationPath, ref: schema, modifiers })
        : toPhpDtoTypeValue({
          schema: context.resolveSchemaRefOnce(schema),
          destinationPath,
          required,
          context,
        })
    case 'array':
      return new PhpDtoArray({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
      })
    case 'object':
      return isEmpty(schema.properties ?? {})
        ? new PhpDtoMap({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : new PhpDtoObject({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
    case 'union':
      return new PhpDtoUnion({ context, schema, modifiers, generatorKey })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-php-dto cannot render: PHP has no type that is two classes at once. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new PhpDtoString({ context, schema, modifiers, generatorKey })
    case 'number':
      return new PhpDtoNumber({ context, schema, modifiers, generatorKey })
    case 'integer':
      return new PhpDtoInteger({ context, schema, modifiers, generatorKey })
    case 'boolean':
      return new PhpDtoBoolean({ context, schema, modifiers, generatorKey })
    case 'void':
      return new PhpDtoVoid({ context, generatorKey })
    case 'unknown':
      return new PhpDtoUnknown({ context, generatorKey, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/**
 * The producer of a schema's type in a doc comment, or `undefined` for a
 * schema whose PHP type says all there is. An array and a map have one:
 * `list<OrderItem>`, `array<string, int>`.
 */
export const toPhpDtoDocValue = (
  { schema: schemaNode, destinationPath, required, context }: TypeSystemArgs<
    SchemaType
  >,
): Stringable | undefined => {
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'ref':
      return isSupported({ ref: schema, context })
        ? undefined
        : toPhpDtoDocValue({
          schema: context.resolveSchemaRefOnce(schema),
          destinationPath,
          required,
          context,
        })
    case 'array':
      return new PhpDtoArrayDoc({
        context,
        destinationPath,
        schema,
        modifiers,
        generatorKey,
      })
    case 'object':
      return isEmpty(schema.properties ?? {})
        ? new PhpDtoMapDoc({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
        })
        : undefined
    case 'custom':
    case 'union':
    case 'intersection':
    case 'string':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      return undefined
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/**
 * The router for the code that reads `expression`, which is a value as
 * `json_decode($json, true)` gave it, into the value of the schema's PHP
 * type.
 *
 * It is exported for generators that read a value of their own, such as
 * the body of a response.
 */
export const toPhpDtoReadValue = (expression: Stringable) =>
(
  { schema: schemaNode, destinationPath, required, context }: TypeSystemArgs<
    SchemaType
  >,
): Stringable => {
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema ? schema.nullable : undefined,
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'ref':
      return isSupported({ ref: schema, context })
        ? new PhpDtoRefRead({
          context,
          destinationPath,
          ref: schema,
          modifiers,
          expression,
        })
        : toPhpDtoReadValue(expression)({
          schema: context.resolveSchemaRefOnce(schema),
          destinationPath,
          required,
          context,
        })
    case 'array':
      return new PhpDtoItemsRead({
        expression,
        modifiers,
        item: toPhpDtoReadValue(ITEM)({
          schema: schema.items,
          destinationPath,
          required: true,
          context,
        }),
      })
    case 'object':
      return isEmpty(schema.properties ?? {})
        ? new PhpDtoMapRead({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
          expression,
        })
        : new PhpDtoObjectRead({
          context,
          destinationPath,
          objectSchema: schema,
          modifiers,
          generatorKey,
          expression,
        })
    case 'custom':
    case 'union':
    case 'intersection':
    case 'string':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      return new PhpDtoPlainRead({ expression, modifiers })
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

/**
 * The router for a schema as the value of the declaration of a model:
 * what follows the name of a class or of an enum. `toIdentifierType` in
 * `base.ts` gives the definition its kind by the same rule, and a schema
 * of any other type has no declaration.
 */
export const toPhpDtoDeclarationValue = (
  { schema: schemaNode, destinationPath, required, context }: TypeSystemArgs<
    SchemaType
  >,
): PhpDtoClass | PhpDtoEnum => {
  const schema: SchemaType = schemaNode

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'object':
      return new PhpDtoClass({
        context,
        destinationPath,
        objectSchema: schema,
        generatorKey,
      })
    case 'string':
      return new PhpDtoEnum({
        context,
        schema,
        modifiers: { required },
        generatorKey,
      })
    case 'custom':
    case 'ref':
    case 'array':
    case 'union':
    case 'intersection':
    case 'number':
    case 'integer':
    case 'boolean':
    case 'void':
    case 'unknown':
      throw new Error(
        `A schema of the type '${schema.type}' has no PHP declaration: a class is an object with properties, and an enum is a string with an enum.`,
      )
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}
