import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { PhpArrayAccess, PhpPropertyAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpArray, PhpArrayEntry } from '@skmtc/lang-php/PhpArray'
import { PhpCall, PhpNamedArgument, PhpNew } from '@skmtc/lang-php/PhpCall'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpDocParam, PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpDocMap } from '@skmtc/lang-php/PhpDocType'
import {
  PhpArrowFunction,
  PhpIsNotNull,
  PhpObjectCast,
} from '@skmtc/lang-php/PhpExpression'
import {
  PhpConstructor,
  PhpMethod,
  PhpParameter,
} from '@skmtc/lang-php/PhpMethod'
import { PhpVariableNames } from '@skmtc/lang-php/PhpNameScope'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import {
  ADDITIONAL_PROPERTIES,
  ATTRIBUTES,
  FROM,
  JSON_SERIALIZABLE,
  JSON_SERIALIZE,
  STD_CLASS,
  VALUE,
} from './base.ts'
import { type PhpDtoValue, toPhpDtoValue } from './PhpDto.ts'
import { PhpDtoMap } from './PhpDtoObject.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type PhpDtoClassArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The pointer of each component that is written in place on the way to the class. */
  inPlace: readonly string[]
}

/**
 * An object with properties, as a class is declared: what follows
 * `final readonly class Order`.
 *
 * ```php
 *  implements \JsonSerializable
 * {
 *     public function __construct(
 *         public string $id,
 *         public ?Address $shipTo = null,
 *         public array $additionalProperties = [],
 *     ) {
 *     }
 *
 *     public static function from(array $attributes): self { … }
 *
 *     public function jsonSerialize(): \stdClass { … }
 * }
 * ```
 *
 * An object that says `additionalProperties` has one more property, which
 * holds each key that is not a declared property.
 */
export class PhpDtoClass extends PhpSnippet {
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, PhpDtoValue>
  // The doc comment above the declaration: PHP's definition reads it here.
  description: Maybe<string>
  construct: PhpConstructor
  from: PhpDtoFrom
  jsonSerialize: PhpDtoJsonSerialize
  value: PhpClassValue

  constructor(
    { context, generatorKey, destinationPath, objectSchema, inPlace }:
      PhpDtoClassArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one PHP name (`user-id` and `user_id`), and a
    // class cannot have two properties of one name.
    const names = new PhpVariableNames()

    const fields = Object.entries(properties).map(([key, property]) =>
      new PhpDtoProperty({
        context,
        destinationPath,
        key,
        name: names.claim(key),
        property,
        inPlace,
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    const rest: Maybe<PhpDtoRest> = objectSchema.additionalProperties.map(() =>
      new PhpDtoRest({
        context,
        generatorKey,
        destinationPath,
        objectSchema,
        name: names.claim(ADDITIONAL_PROPERTIES),
        keys: fields.map((field) => field.key),
        inPlace,
      })
    )

    // PHP wants each parameter with a default after each one with none.
    const present = fields.filter((field) => field.required)
    const absent = fields.filter((field) => !field.required)

    this.properties = Object.fromEntries(
      fields.map((field) => [field.key, field.type]),
    )

    this.construct = new PhpConstructor({
      parameters: [
        ...[...present, ...absent].map((field) => field.parameter),
        rest.map(({ parameter }) => parameter),
      ],
    })

    this.from = new PhpDtoFrom([
      ...fields.map((field) => field.argument),
      rest.map(({ argument }) => argument),
    ])

    this.jsonSerialize = new PhpDtoJsonSerialize({
      present: present.map((field) => field.entry),
      absent: absent.map((field) => field.entry),
      rest: rest.map(({ output }) => output),
    })

    this.value = new PhpClassValue({
      interfaces: [JSON_SERIALIZABLE],
      members: [this.construct, this.from, this.jsonSerialize],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type PhpDtoPropertyArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  /** The PHP name, with no `$`, unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
  inPlace: readonly string[]
}

/**
 * What the document says about one property, and the three places of the
 * class that it is written in:
 *
 * ```php
 * public ?Address $shipTo = null                                                    the parameter
 * shipTo: isset($attributes['ship_to']) ? Address::from($attributes['ship_to']) : null    the argument
 * 'ship_to' => $this->shipTo                                                        the entry
 * ```
 *
 * A property that can be absent has the default `null`.
 */
class PhpDtoProperty {
  key: string
  required: boolean
  type: PhpDtoValue
  parameter: PhpParameter
  argument: PhpNamedArgument
  entry: PhpArrayEntry

  constructor(
    {
      context,
      destinationPath,
      key,
      name,
      property,
      required,
      inPlace,
    }: PhpDtoPropertyArgs,
  ) {
    this.key = key
    this.required = required

    this.type = toPhpDtoValue({
      context,
      destinationPath,
      schema: property,
      required,
      inPlace,
      expression: new PhpArrayAccess({
        array: new PhpVariable(ATTRIBUTES),
        key,
      }),
      output: new PhpPropertyAccess({ name }),
    })

    this.parameter = new PhpParameter({
      name,
      type: this.type,
      modifiers: ['public'],
      optional: !required,
      defaultValue: nothing,
      description: 'description' in property ? property.description : nothing,
      tags: [
        this.type.doc.map((value) => new PhpDocTag({ name: 'var', value })),
      ],
    })

    this.argument = new PhpNamedArgument({ name, value: this.type.read })
    this.entry = new PhpArrayEntry({ key, value: this.type.write })
  }
}

type PhpDtoRestArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: WorkspacePath
  objectSchema: OasObject
  /** The PHP name of the property, with no `$`, unique in its class. */
  name: string
  /** The key of each declared property. */
  keys: string[]
  inPlace: readonly string[]
}

/**
 * The keys of an object that `additionalProperties` allows: one property
 * of the class that holds them all, and the three places that it is
 * written in.
 *
 * ```php
 * /**
 *  * @var array<string, int>
 *  *\/
 * public array $additionalProperties = []                     the parameter
 * additionalProperties: array_diff_key($attributes, [         the argument
 *     'id' => true,
 * ])
 * ```
 *
 * `array_diff_key` gives each key of the JSON object that is not a
 * declared property. The values are read and typed as the values of a map
 * are (`PhpDtoMap`). `PhpDtoJsonSerialize` writes them back.
 */
class PhpDtoRest {
  type: PhpDtoMap
  parameter: PhpParameter
  argument: PhpNamedArgument
  /** The property where `jsonSerialize` reads it. */
  output: PhpPropertyAccess

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      name,
      keys,
      inPlace,
    }: PhpDtoRestArgs,
  ) {
    this.output = new PhpPropertyAccess({ name })

    this.type = new PhpDtoMap({
      context,
      generatorKey,
      destinationPath,
      schema: objectSchema,
      modifiers: { required: true, nullable: false },
      inPlace,
      output: this.output,
      expression: new PhpCall({
        callee: 'array_diff_key',
        arguments: [
          new PhpVariable(ATTRIBUTES),
          new PhpArray(
            keys.map((key) => new PhpArrayEntry({ key, value: true })),
          ),
        ],
      }),
    })

    this.parameter = new PhpParameter({
      name,
      type: this.type,
      modifiers: ['public'],
      defaultValue: new Present(new PhpArray([])),
      description: nothing,
      tags: [new PhpDocTag({ name: 'var', value: this.type.doc })],
    })

    this.argument = new PhpNamedArgument({ name, value: this.type.read })
  }
}

/**
 * The method that makes the object from the array of its JSON object, as
 * `json_decode($json, true)` gives it. The arguments are named, so their
 * order is the order of the document.
 *
 * ```php
 * /**
 *  * @param array<string, mixed> $attributes
 *  *\/
 * public static function from(array $attributes): self
 * {
 *     return new self(
 *         id: $attributes['id'],
 *         shipTo: isset($attributes['shipTo']) ? Address::from($attributes['shipTo']) : null,
 *     );
 * }
 * ```
 */
class PhpDtoFrom extends PhpMethod {
  constructor(properties: (PhpNamedArgument | Maybe<PhpNamedArgument>)[]) {
    super({
      name: FROM,
      modifiers: ['public', 'static'],
      parameters: [
        new PhpParameter({
          name: ATTRIBUTES,
          type: 'array',
          defaultValue: nothing,
          description: nothing,
        }),
      ],
      returnType: 'self',
      description: nothing,
      statements: [
        new PhpReturn(
          new PhpNew({ className: 'self', arguments: properties, lines: true }),
        ),
      ],
      tags: [
        new PhpDocTag({
          name: 'param',
          value: new PhpDocParam({
            type: new PhpDocMap(nothing),
            name: ATTRIBUTES,
          }),
        }),
      ],
    })
  }
}

type PhpDtoJsonSerializeArgs = {
  /** The entries of the properties that are always there. */
  present: PhpArrayEntry[]
  /** The entries of the properties that can be absent. */
  absent: PhpArrayEntry[]
  /** The property that holds the keys that are not declared properties, when the object allows them. */
  rest: Maybe<PhpPropertyAccess>
}

/**
 * The entries of the properties that can be absent, with each entry that is
 * `null` left out.
 *
 * ```php
 * array_filter([
 *     'shipTo' => $this->shipTo,
 * ], static fn (mixed $value): bool => $value !== null)
 * ```
 */
class PhpDtoAbsentEntries extends PhpCall {
  constructor(absent: PhpArrayEntry[]) {
    super({
      callee: 'array_filter',
      arguments: [
        new PhpArray(absent),
        new PhpArrowFunction({
          parameters: [
            new PhpParameter({
              name: VALUE,
              type: 'mixed',
              defaultValue: nothing,
              description: nothing,
            }),
          ],
          returnType: 'bool',
          body: new PhpIsNotNull(new PhpVariable(VALUE)),
        }),
      ],
    })
  }
}

/**
 * The method that `json_encode` calls for the object. It gives the JSON
 * object: `json_encode` then writes each class and each case of an enum in
 * it by its own rule.
 *
 * ```php
 * public function jsonSerialize(): \stdClass
 * {
 *     return (object) array_replace([
 *         'id' => $this->id,
 *     ], array_filter([
 *         'shipTo' => $this->shipTo,
 *     ], static fn (mixed $value): bool => $value !== null), $this->additionalProperties);
 * }
 * ```
 *
 * A property that can be absent is left out when it is `null`. A property
 * that is always there is written, as `null` too.
 *
 * The method gives an object and not an array. `json_encode` writes an
 * empty array as `[]`, and a class with no value to write is `{}`.
 *
 * The properties that can be absent and the keys that are not declared
 * properties are added with `array_replace`. A spread (`...`) gives a new
 * number to a key that is a number, and `array_replace` keeps it. A class
 * with neither gives its array as it is.
 */
class PhpDtoJsonSerialize extends PhpMethod {
  constructor({ present, absent, rest }: PhpDtoJsonSerializeArgs) {
    const declared = new PhpArray(present)

    const absentEntries: Maybe<PhpDtoAbsentEntries> = absent.length === 0
      ? nothing
      : new Present(new PhpDtoAbsentEntries(absent))

    super({
      name: JSON_SERIALIZE,
      modifiers: ['public'],
      parameters: [],
      returnType: STD_CLASS,
      description: nothing,
      statements: [
        new PhpReturn(
          new PhpObjectCast(
            absentEntries.isNothing() && rest.isNothing()
              ? declared
              : new PhpCall({
                callee: 'array_replace',
                arguments: [declared, absentEntries, rest],
              }),
          ),
        ),
      ],
    })
  }
}
