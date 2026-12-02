import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { PhpArray, PhpArrayEntry, PhpSpread } from '@skmtc/lang-php/PhpArray'
import { PhpCall, PhpNamedArgument } from '@skmtc/lang-php/PhpCall'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpDocTag } from '@skmtc/lang-php/PhpDocBlock'
import {
  PhpConstructor,
  PhpMethod,
  PhpParameter,
} from '@skmtc/lang-php/PhpMethod'
import { PhpNameScope } from '@skmtc/lang-php/PhpNameScope'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { toStringLiteral } from '@skmtc/lang-php/toStringLiteral'
import { toPropertyName } from './base.ts'
import {
  toPhpDtoDocValue,
  toPhpDtoReadValue,
  toPhpDtoTypeValue,
} from './PhpDto.ts'

/** The class of PHP whose `jsonSerialize` method `json_encode` calls. */
const JSON_SERIALIZABLE = 'JsonSerializable'

/** The parameter of `fromArray`: the array that `json_decode` gave for the object. */
const DATA = 'data'

/** What the doc comment of `fromArray` says about its parameter. */
const DATA_DOC = 'array<string, mixed> $data'

/** What the doc comment of `jsonSerialize` says about its result. */
const JSON_DOC = 'array<string, mixed>'

type PhpDtoClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a class is declared: what follows
 * `final readonly class Order`.
 *
 * ```php
 *  implements JsonSerializable
 * {
 *     public function __construct(
 *         public string $id,
 *         public ?Address $shipTo = null,
 *     ) {
 *     }
 *
 *     public static function fromArray(array $data): self { … }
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
  properties: Record<string, TypeSystemValue>
  // The doc comment above the declaration: PHP's definition reads it here.
  description: string | undefined
  construct: PhpConstructor
  fromArray: PhpDtoFromArray
  jsonSerialize: PhpDtoJsonSerialize
  value: PhpClassValue

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: PhpDtoClassArgs,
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
    const names = new PhpNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    const fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new PhpDtoProperty({
        context,
        destinationPath,
        key,
        name: names.claim(toPropertyName(key)),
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

    this.fromArray = new PhpDtoFromArray(fields.map((field) => field.argument))

    this.jsonSerialize = new PhpDtoJsonSerialize({
      present: present.map((field) => field.entry),
      absent: absent.map((field) => field.entry),
    })

    this.value = new PhpClassValue({
      interfaces: [JSON_SERIALIZABLE],
      members: [this.construct, this.fromArray, this.jsonSerialize],
    })

    this.register({ imports: [JSON_SERIALIZABLE], destinationPath })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type PhpDtoPropertyArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The PHP name: from `toPropertyName`, and unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * What the document says about one property, and the three places of the
 * class that it is written in:
 *
 * ```php
 * public ?Address $shipTo = null                                               the parameter
 * shipTo: isset($data['ship_to']) ? Address::fromArray($data['ship_to']) : null    the argument
 * 'ship_to' => $this->shipTo                                                   the entry
 * ```
 *
 * A property that can be absent has the default `null`.
 */
class PhpDtoProperty {
  key: string
  required: boolean
  type: TypeSystemValue
  parameter: PhpParameter
  argument: PhpNamedArgument
  entry: PhpArrayEntry

  constructor(
    { context, destinationPath, key, name, property, required }:
      PhpDtoPropertyArgs,
  ) {
    const args = { destinationPath, schema: property, required, context }

    this.key = key
    this.required = required
    this.type = toPhpDtoTypeValue(args)

    const docType = toPhpDtoDocValue(args)

    this.parameter = new PhpParameter({
      name,
      type: this.type,
      modifiers: ['public'],
      defaultValue: required ? undefined : 'null',
      description: 'description' in property ? property.description : undefined,
      tags: [
        docType === undefined
          ? undefined
          : new PhpDocTag({ name: 'var', value: docType }),
      ],
    })

    this.argument = new PhpNamedArgument({
      name,
      value: toPhpDtoReadValue(new PhpDtoDataKey(key))(args),
    })

    this.entry = new PhpArrayEntry({
      key,
      value: new PhpDtoPropertyValue(name),
    })
  }
}

/** The value of a key of the JSON object, as `fromArray` gets it: `$data['ship_to']`. */
class PhpDtoDataKey {
  key: string

  constructor(key: string) {
    this.key = key
  }

  toString(): string {
    return `$data[${toStringLiteral(this.key)}]`
  }
}

/** The value of a property of the object: `$this->shipTo`. */
class PhpDtoPropertyValue {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return `$this->${this.name}`
  }
}

/**
 * The method that makes the object from the array of its JSON object, as
 * `json_decode($json, true)` gives it. The arguments are named, so their
 * order is the order of the document.
 *
 * ```php
 * /**
 *  * @param array<string, mixed> $data
 *  *\/
 * public static function fromArray(array $data): self
 * {
 *     return new self(
 *         id: $data['id'],
 *         shipTo: isset($data['shipTo']) ? Address::fromArray($data['shipTo']) : null,
 *     );
 * }
 * ```
 */
class PhpDtoFromArray {
  method: PhpMethod

  constructor(properties: PhpNamedArgument[]) {
    this.method = new PhpMethod({
      name: 'fromArray',
      modifiers: ['public', 'static'],
      parameters: [new PhpParameter({ name: DATA, type: 'array' })],
      returnType: 'self',
      statements: [
        new PhpReturn(
          new PhpCall({ callee: 'new self', arguments: properties }),
        ),
      ],
      tags: [new PhpDocTag({ name: 'param', value: DATA_DOC })],
    })
  }

  toString(): string {
    return `${this.method}`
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
class PhpDtoJsonSerialize {
  method: PhpMethod

  constructor({ present, absent }: PhpDtoJsonSerializeArgs) {
    this.method = new PhpMethod({
      name: 'jsonSerialize',
      modifiers: ['public'],
      parameters: [],
      returnType: 'array',
      statements: [
        new PhpReturn(
          new PhpArray([
            ...present,
            absent.length === 0
              ? undefined
              : new PhpSpread(new PhpDtoPresentEntries(absent)),
          ]),
        ),
      ],
      tags: [new PhpDocTag({ name: 'return', value: JSON_DOC })],
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/** The entries of an array whose value is not `null`. */
class PhpDtoPresentEntries {
  entries: PhpArray

  constructor(entries: PhpArrayEntry[]) {
    this.entries = new PhpArray(entries)
  }

  toString(): string {
    return `array_filter(${this.entries}, static fn (mixed $value): bool => $value !== null)`
  }
}
