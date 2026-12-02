import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { PhpName } from '@skmtc/lang-php/PhpName'
import { GENERATOR_ID, toPhpDtoDeclarationValue } from './base.ts'
import { PhpDtoArray } from './PhpDtoArray.ts'
import { PhpDtoClass } from './PhpDtoClass.ts'
import { PhpDtoEnum } from './PhpDtoEnum.ts'
import { PhpDtoMap, PhpDtoObject } from './PhpDtoObject.ts'
import { PhpDtoRef } from './PhpDtoRef.ts'
import {
  PhpDtoBoolean,
  PhpDtoCustom,
  PhpDtoInteger,
  PhpDtoNumber,
  PhpDtoString,
  PhpDtoUnknown,
  PhpDtoVoid,
} from './PhpDtoScalars.ts'
import { PhpDtoRefTarget } from './PhpDtoRefTarget.ts'
import { PhpDtoUnion } from './PhpDtoUnion.ts'

// PHP writes a schema in two positions, and each has a router. Each router
// is one switch on the type of the schema.
//
// - toPhpDtoValue: a schema where it is used. The producer renders the PHP
//   type (`?Address`, `array`). Its `doc` field is the type in a doc
//   comment, where that says more (`list<OrderItem>`), and its `read`
//   field is the code that makes the value from what `json_decode` gave
//   (`Address::from($attributes['shipTo'])`).
// - toPhpDtoModelValue: what follows the name of a class or an enum.

/** What a generator gives to {@link toPhpDtoValue}. */
export type PhpDtoArgs = {
  context: GenerateContextType
  schema: SchemaType
  required: boolean
  /**
   * Whether a `$ref` on the way to the schema said `nullable`. The schema
   * can say it itself too.
   */
  nullable?: boolean
  /** The name that an inline object of the schema gives its class. */
  inlineName: PhpName
  /** The file that writes the type. */
  destinationPath: string
  /** The value as `json_decode($json, true)` gave it: `$attributes['id']`, `$data`. */
  expression: Stringable
}

/** The producer of a schema where it is used. */
export type PhpDtoValue =
  | PhpDtoCustom
  | PhpDtoRef
  | PhpDtoArray
  | PhpDtoMap
  | PhpDtoObject
  | PhpDtoUnion
  | PhpDtoString
  | PhpDtoNumber
  | PhpDtoInteger
  | PhpDtoBoolean
  | PhpDtoVoid
  | PhpDtoUnknown

/**
 * The router for a schema where it is used: in a property, a parameter or
 * a result.
 *
 * The producer renders the PHP type. It has two more parts: `doc`, the
 * type in a doc comment (`undefined` when the PHP type says all there
 * is), and `read`, the code that reads `expression` into the value of the
 * type.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters and the result of a client method.
 */
export const toPhpDtoValue = (args: PhpDtoArgs): PhpDtoValue => {
  const { context, destinationPath, expression, required, inlineName } = args

  const schema = args.schema

  const declaration = toPhpDtoDeclarationValue(schema)

  // PHP has no value for "not there", so `null` is all that `modifiers`
  // says: see `PhpDtoNullability`.
  const modifiers = {
    required,
    nullable: args.nullable === true || declaration.isNullable,
  }

  const common = {
    context,
    destinationPath,
    modifiers,
    expression,
    inlineName,
    generatorKey: toGeneratorOnlyKey({ generatorId: GENERATOR_ID }),
  }

  switch (schema.type) {
    case 'custom':
      return new PhpDtoCustom({ ...common, schema })
    // PHP has no second name for a type. So a `$ref` to a component with
    // no declaration (a scalar, an array, a map, a union) is rendered as
    // the component is. A component can say `nullable` itself, and each
    // reference to it then says so.
    case 'ref': {
      const target = new PhpDtoRefTarget({ context, ref: schema, modifiers })

      return target.identifierType === undefined
        ? toPhpDtoValue({ ...args, ...target.args })
        : new PhpDtoRef({ ...common, schema, modifiers: target.modifiers })
    }
    case 'array':
      return new PhpDtoArray({ ...common, schema })
    case 'object':
      return declaration.identifierType === undefined
        ? new PhpDtoMap({ ...common, schema })
        : new PhpDtoObject({ ...common, schema })
    case 'union':
      return new PhpDtoUnion({ ...common, schema })
    case 'intersection':
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an allOf that keeps a $ref, which gen-php-dto cannot render: PHP has no type that is two classes at once. Set settings.parse.intersections to "merge" in skmtc.config.json, and the parser merges each allOf into one schema.`,
      )
    case 'string':
      return new PhpDtoString({ ...common, schema })
    case 'number':
      return new PhpDtoNumber({ ...common, schema })
    case 'integer':
      return new PhpDtoInteger({ ...common, schema })
    case 'boolean':
      return new PhpDtoBoolean({ ...common, schema })
    case 'void':
      return new PhpDtoVoid({ ...common, schema })
    case 'unknown':
      return new PhpDtoUnknown({ ...common, schema })
    // A variant that core adds fails to compile here until it has a case.
    default: {
      const _exhaustive: never = schema
      throw new Error(
        `Unhandled schema type: ${Reflect.get(_exhaustive, 'type')}`,
      )
    }
  }
}

type PhpDtoDeclarationArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the declaration. */
  name: PhpName
}

/**
 * The router for a schema as the value of the declaration of a model:
 * what follows the name of a class or of an enum. `PhpDtoDeclaration` in
 * `base.ts` says which schemas have a declaration, and a schema of any
 * other type has none.
 */
export const toPhpDtoModelValue = (
  { schema: schemaNode, destinationPath, context, name }: PhpDtoDeclarationArgs,
): PhpDtoClass | PhpDtoEnum => {
  // TypeScript does not narrow a type parameter by discriminant, so the
  // schema is widened to the union that the switch narrows.
  const schema: OasSchema | OasRef<'schema'> = schemaNode

  const generatorKey = toGeneratorOnlyKey({ generatorId: GENERATOR_ID })

  switch (schema.type) {
    case 'object':
      return new PhpDtoClass({
        context,
        destinationPath,
        objectSchema: schema,
        generatorKey,
        name,
      })
    case 'string':
      return new PhpDtoEnum({ context, schema, generatorKey })
    case 'ref':
    case 'array':
    case 'union':
    case 'intersection':
    case 'number':
    case 'integer':
    case 'boolean':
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
