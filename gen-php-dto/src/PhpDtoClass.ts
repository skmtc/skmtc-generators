import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { PhpArrayAccess, PhpPropertyAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpArray, PhpArrayEntry, PhpSpread } from '@skmtc/lang-php/PhpArray'
import { PhpCall, PhpNamedArgument, PhpNew } from '@skmtc/lang-php/PhpCall'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpDocParam, PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import { PhpDocMap } from '@skmtc/lang-php/PhpDocType'
import { PhpArrowFunction, PhpIsNotNull } from '@skmtc/lang-php/PhpExpression'
import {
  PhpConstructor,
  PhpMethod,
  PhpParameter,
} from '@skmtc/lang-php/PhpMethod'
import type { PhpName } from '@skmtc/lang-php/PhpName'
import { PhpVariableNames } from '@skmtc/lang-php/PhpNameScope'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import {
  ATTRIBUTES,
  FROM,
  JSON_SERIALIZABLE,
  JSON_SERIALIZE,
  VALUE,
} from './base.ts'
import { type PhpDtoValue, toPhpDtoValue } from './PhpDto.ts'

type PhpDtoClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The name of the class. An inline object of a property takes it first. */
  name: PhpName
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
 *     ) {
 *     }
 *
 *     public static function from(array $attributes): self { … }
 *
 *     public function jsonSerialize(): array { … }
 * }
 * ```
 *
 * The class keeps its declared properties only: a key of an object with
 * `additionalProperties` that the class has no property for is left out.
 */
export class PhpDtoClass extends PhpSnippet {
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, PhpDtoValue>
  // The doc comment above the declaration: PHP's definition reads it here.
  description: string | undefined
  construct: PhpConstructor
  from: PhpDtoFrom
  jsonSerialize: PhpDtoJsonSerialize
  value: PhpClassValue

  constructor(
    { context, generatorKey, destinationPath, objectSchema, name }:
      PhpDtoClassArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [] } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one PHP name (`user-id` and `user_id`), and a
    // class cannot have two properties of one name.
    const names = new PhpVariableNames()

    // `properties` is `null` on a nullable object with a `null` default.
    const fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new PhpDtoProperty({
        context,
        destinationPath,
        key,
        name: names.claim(key),
        inlineName: name.with(key),
        property,
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    // PHP wants each parameter with a default after each one with none.
    const present = fields.filter((field) => field.required)
    const absent = fields.filter((field) => !field.required)

    this.properties = Object.fromEntries(
      fields.map((field) => [field.key, field.type]),
    )

    this.construct = new PhpConstructor({
      parameters: [...present, ...absent].map((field) => field.parameter),
    })

    this.from = new PhpDtoFrom(fields.map((field) => field.argument))

    this.jsonSerialize = new PhpDtoJsonSerialize({
      present: present.map((field) => field.entry),
      absent: absent.map((field) => field.entry),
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
  destinationPath: string
  key: string
  /** The PHP name, with no `$`, unique in its class. */
  name: string
  /** The name that an inline object of the property gives its class. */
  inlineName: PhpName
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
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
    { context, destinationPath, key, name, inlineName, property, required }:
      PhpDtoPropertyArgs,
  ) {
    this.key = key
    this.required = required

    this.type = toPhpDtoValue({
      context,
      destinationPath,
      schema: property,
      required,
      inlineName,
      expression: new PhpArrayAccess({
        array: new PhpVariable(ATTRIBUTES),
        key,
      }),
    })

    this.parameter = new PhpParameter({
      name,
      type: this.type,
      modifiers: ['public'],
      optional: !required,
      description: 'description' in property ? property.description : undefined,
      tags: [
        this.type.doc === undefined
          ? undefined
          : new PhpDocTag({ name: 'var', value: this.type.doc }),
      ],
    })

    this.argument = new PhpNamedArgument({ name, value: this.type.read })

    this.entry = new PhpArrayEntry({
      key,
      value: new PhpPropertyAccess({ name }),
    })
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
  constructor(properties: PhpNamedArgument[]) {
    super({
      name: FROM,
      modifiers: ['public', 'static'],
      parameters: [new PhpParameter({ name: ATTRIBUTES, type: 'array' })],
      returnType: 'self',
      statements: [
        new PhpReturn(
          new PhpNew({ className: 'self', arguments: properties, lines: true }),
        ),
      ],
      tags: [
        new PhpDocTag({
          name: 'param',
          value: new PhpDocParam({ type: new PhpDocMap(), name: ATTRIBUTES }),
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
}

/**
 * The method that `json_encode` calls for the object. It gives the array
 * of the JSON object: `json_encode` then writes each class and each case
 * of an enum in it by its own rule.
 *
 * ```php
 * /**
 *  * @return array<string, mixed>
 *  *\/
 * public function jsonSerialize(): array
 * {
 *     return [
 *         'id' => $this->id,
 *         ...array_filter([
 *             'shipTo' => $this->shipTo,
 *         ], static fn (mixed $value): bool => $value !== null),
 *     ];
 * }
 * ```
 *
 * A property that can be absent is left out when it is `null`. A property
 * that is always there is written, as `null` too.
 */
class PhpDtoJsonSerialize extends PhpMethod {
  constructor({ present, absent }: PhpDtoJsonSerializeArgs) {
    super({
      name: JSON_SERIALIZE,
      modifiers: ['public'],
      parameters: [],
      returnType: 'array',
      statements: [
        new PhpReturn(
          new PhpArray([
            ...present,
            absent.length === 0 ? undefined : new PhpSpread(
              new PhpCall({
                callee: 'array_filter',
                arguments: [
                  new PhpArray(absent),
                  new PhpArrowFunction({
                    parameters: [
                      new PhpParameter({ name: VALUE, type: 'mixed' }),
                    ],
                    returnType: 'bool',
                    body: new PhpIsNotNull(new PhpVariable(VALUE)),
                  }),
                ],
              }),
            ),
          ]),
        ),
      ],
      tags: [new PhpDocTag({ name: 'return', value: new PhpDocMap() })],
    })
  }
}
