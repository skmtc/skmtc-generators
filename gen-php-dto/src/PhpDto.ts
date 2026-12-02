import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import type { PhpName } from '@skmtc/lang-php/PhpName'
import {
  GENERATOR_ID,
  PhpDtoEnumDeclaration,
  toPhpDtoDeclarationValue,
} from './base.ts'
import { PhpDtoArray } from './PhpDtoArray.ts'
import { PhpDtoInlineEnum } from './PhpDtoEnum.ts'
import { PhpDtoMap, PhpDtoObject } from './PhpDtoObject.ts'
import { PhpDtoRef } from './PhpDtoRef.ts'
import { PhpDtoRefTarget } from './PhpDtoRefTarget.ts'
import {
  PhpDtoBoolean,
  PhpDtoCustom,
  PhpDtoInteger,
  PhpDtoNumber,
  PhpDtoString,
  PhpDtoUnknown,
  PhpDtoVoid,
} from './PhpDtoScalars.ts'
import { PhpDtoUnion } from './PhpDtoUnion.ts'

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
  /** The value where `json_encode` reads it: `$this->id`. Defaults to `expression`. */
  output?: Stringable
  /**
   * The pointer of each component with no declaration that is written in
   * place on the way to the schema. The router adds to it, and a caller
   * gives none.
   */
  inPlace?: readonly string[]
}

/** The producer of a schema where it is used. */
export type PhpDtoValue =
  | PhpDtoCustom
  | PhpDtoRef
  | PhpDtoArray
  | PhpDtoMap
  | PhpDtoObject
  | PhpDtoInlineEnum
  | PhpDtoUnion
  | PhpDtoString
  | PhpDtoNumber
  | PhpDtoInteger
  | PhpDtoBoolean
  | PhpDtoVoid
  | PhpDtoUnknown

/**
 * The router: the producer of a schema where it is used, in a property, a
 * parameter or a result.
 *
 * The producer renders the PHP type (`?Address`, `array`). It has three
 * more parts:
 *
 * - `doc`: the type in a doc comment, where that says more
 *   (`list<OrderItem>`), or `undefined`.
 * - `read`: the code that makes the value from `expression`, which is what
 *   `json_decode` gave (`Address::from($attributes['shipTo'])`).
 * - `write`: the code that gives `output` to `json_encode`.
 *
 * `base.ts` says which schemas have a declaration of their own
 * (`toPhpDtoDeclarationValue`). An object and an enum with one are a class and
 * an enum in a file of their own, and the producer here is their name.
 *
 * It is exported for generators that write types of their own, such as
 * the parameters and the result of a client method.
 */
export const toPhpDtoValue = (args: PhpDtoArgs): PhpDtoValue => {
  const {
    context,
    destinationPath,
    expression,
    required,
    inlineName,
    output = expression,
    inPlace = [],
  } = args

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
    output,
    inlineName,
    inPlace,
    generatorKey: toGeneratorOnlyKey({ generatorId: GENERATOR_ID }),
  }

  switch (schema.type) {
    case 'custom':
      return new PhpDtoCustom({ ...common, schema })
    // `PhpDtoRefTarget` says what a `$ref` is written as: the name of a
    // class or an enum, the target itself for a target with no
    // declaration, or `mixed` for a `$ref` that closes a cycle of those.
    case 'ref': {
      const target = new PhpDtoRefTarget({
        context,
        ref: schema,
        modifiers,
        inPlace,
      })

      if (target.identifierType !== undefined) {
        return new PhpDtoRef({ ...common, schema, modifiers: target.modifiers })
      }

      return target.inCycle
        ? new PhpDtoUnknown({ ...common, schema })
        : toPhpDtoValue({ ...args, ...target.args })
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
      return declaration instanceof PhpDtoEnumDeclaration
        ? new PhpDtoInlineEnum({ ...common, schema, declaration })
        : new PhpDtoString({ ...common, schema })
    case 'number':
      return new PhpDtoNumber({ ...common, schema })
    case 'integer':
      return declaration instanceof PhpDtoEnumDeclaration
        ? new PhpDtoInlineEnum({ ...common, schema, declaration })
        : new PhpDtoInteger({ ...common, schema })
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
