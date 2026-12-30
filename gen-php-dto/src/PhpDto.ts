import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { Stringable } from '@skmtc/core/Stringable'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { GENERATOR_ID, toPhpDtoDeclarationValue } from './base.ts'
import { PhpDtoArray } from './PhpDtoArray.ts'
import { PhpDtoMap } from './PhpDtoObject.ts'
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
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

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
  /** The file that writes the type. */
  destinationPath: WorkspacePath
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
 *   (`list<OrderItem>`), or `nothing`.
 * - `read`: the code that makes the value from `expression`, which is what
 *   `json_decode` gave (`Address::from($attributes['shipTo'])`).
 * - `write`: the code that gives `output` to `json_encode`.
 *
 * `base.ts` says which schemas have a declaration of their own
 * (`toPhpDtoDeclarationValue`). A `$ref` to one is the name of its class or
 * of its enum. The parser makes each inline object, union and enum of two
 * values or more a component, so a type position has a `$ref` to it.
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
    output = expression,
    inPlace = [],
  } = args

  const schema = args.schema

  const declaration = toPhpDtoDeclarationValue(schema)

  // PHP has no value for "not there", so `null` is all that `modifiers`
  // says: see `PhpDtoNullability`.
  const modifiers = {
    required,
    nullable: args.nullable || declaration.isNullable,
  }

  const common = {
    context,
    destinationPath,
    modifiers,
    expression,
    output,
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
    // An object with properties is a class, and a class is a model with a
    // name of its own: a type position names it with a `$ref`.
    case 'object':
      if (declaration.identifierType !== undefined) {
        throw new Error(
          `${schema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-php-dto cannot render: PHP can only name a class there. The parser makes each object of the document a component, so such a position has a $ref.`,
        )
      }

      return new PhpDtoMap({ ...common, schema })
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
