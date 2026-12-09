import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { toProse } from '@skmtc/core/toProse'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaCaseClass } from '@skmtc/lang-scala/ScalaCaseClass'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaIndented } from '@skmtc/lang-scala/ScalaIndented'
import { ScalaList } from '@skmtc/lang-scala/ScalaList'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaObject } from '@skmtc/lang-scala/ScalaObject'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import {
  ADDITIONAL_PROPERTIES,
  CURSOR,
  KNOWN_KEYS,
  toFieldName,
  toPropertyTypeName,
} from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCirceMap } from './ScalaCirceObject.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { CompanionScope } from './ScalaCirceScope.ts'
import { ScalaCirceString } from './ScalaCirceString.ts'
import { ObjectProperties } from './SchemaFacts.ts'

type ScalaCirceClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The name of the case class that the declaration declares. */
  typeName: string
  /** The class as code outside its scope writes it: `Order`, `Order.ShipTo`. */
  reference: Stringable
}

/**
 * An object with properties, as a case class is declared: what follows
 * `final case class Order`.
 *
 * ```scala
 * (
 *   id: String,
 *   shipTo: Option[Order.ShipTo] = None
 * )
 *
 * object Order:
 *   given Encoder.AsObject[Order] = …
 *
 *   given Decoder[Order] = …
 *
 *   final case class ShipTo( … )
 * ```
 *
 * The fields that a caller must give come first, in the order of the
 * document. The fields with a default come after them.
 *
 * The codecs are written out, and not derived: the key on the wire then
 * differs from the name of the field where it must (`ship_to`, `type`)
 * with no `Configuration`, and the codec decides between `null` and an
 * absent key itself.
 *
 * A schema with `additionalProperties` gives a last field, a map of the
 * keys that the class has no property for: see {@link ScalaCirceRest}.
 * With no `additionalProperties`, the decoder leaves out such a key.
 *
 * The type of an inline property (an object with properties, or an enum)
 * is declared in the companion, after the codecs.
 */
export class ScalaCirceClass extends ScalaSnippet {
  fields: ScalaCirceField[]
  rest: ScalaCirceRest | undefined
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: Scala's definition reads it here.
  doc: ScalaDoc
  parameters: ScalaCaseClass
  companion: ScalaObject

  constructor(
    { context, generatorKey, destinationPath, objectSchema, typeName, reference }:
      ScalaCirceClassArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [] } = objectSchema

    // Two keys can give one Scala name (`user-id` and `user_id`), and a
    // case class cannot have two fields of one name.
    const names = new ScalaNameScope()

    const scope = new CompanionScope({ owner: reference, ownerName: typeName })

    // `properties` is `null` on a nullable object with a `null` default.
    const fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new ScalaCirceField({
        context,
        destinationPath,
        key,
        name: names.claim(toFieldName(key)),
        property,
        place: new ScalaCircePlace({ scope, name: toPropertyTypeName(key) }),
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    // A positional call gives the first fields, so those with a default
    // are last. The sort keeps the order of the document in each group.
    this.fields = fields.toSorted((a, b) => Number(a.hasDefault) - Number(b.hasDefault))

    this.rest = new ObjectProperties(objectSchema).hasMap
      ? new ScalaCirceRest({
        context,
        generatorKey,
        destinationPath,
        schema: objectSchema.additionalProperties,
        name: names.claim(ADDITIONAL_PROPERTIES),
        place: new ScalaCircePlace({ scope, name: toPropertyTypeName(ADDITIONAL_PROPERTIES) }),
        fields: this.fields,
      })
      : undefined

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.doc = new ScalaDoc({ description: objectSchema.description, params: this.fields })
    this.parameters = new ScalaCaseClass([...this.fields, this.rest])

    const codec = { context, destinationPath, typeName, fields: this.fields, rest: this.rest }

    this.companion = new ScalaObject({
      name: typeName,
      members: [
        this.rest?.knownKeys,
        new ScalaCirceEncoder(codec),
        new ScalaCirceDecoder(codec),
        ...scope.definitions,
      ],
    })
  }

  override toString(): string {
    return `${this.parameters}

${this.companion}`
  }
}

type ScalaCirceFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Scala name: from `toFieldName`, and unique in its class. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
  /** Where the type of the property is written: the companion declares an inline type. */
  place: ScalaCircePlace
}

/**
 * One property of a case class: its field.
 *
 * ```scala
 * shipTo: Option[Address] = None
 * ```
 *
 * A field that can be absent is `None` when the caller gives no value. A
 * required field that has one possible value (an inline enum of one
 * value) has that value as its default: `kind: Cat.Kind = Cat.Kind.Cat`.
 * The description of the property is a `@param` line in the comment of
 * the class.
 */
class ScalaCirceField extends ScalaSnippet {
  key: string
  name: string
  required: boolean
  /** Whether a caller can leave the field out. */
  hasDefault: boolean
  /** `ScalaDoc` leaves out a field whose description is `undefined`, so `nothing` becomes `undefined` here. */
  description: string | undefined
  type: TypeSystemValue
  field: ScalaParameter

  constructor(
    { context, destinationPath, key, name, property, required, place }: ScalaCirceFieldArgs,
  ) {
    super({ context })

    this.key = key
    this.name = name
    this.required = required
    // A reference gives its sibling `description` as raw text or `undefined`, so `toProse`
    // trims it and drops an empty one. A schema gives it as a `Maybe`.
    this.description = property.isRef()
      ? toProse(property.description).valueOr(undefined)
      : 'description' in property
      ? property.description.valueOr(undefined)
      : undefined

    this.type = toScalaCirceValue(place)({
      destinationPath,
      schema: property,
      required,
      context,
    })

    const defaultValue = this.type instanceof ScalaCirceString ? this.type.constant : undefined

    this.hasDefault = !required || defaultValue !== undefined
    this.field = new ScalaParameter({ name, type: this.type, required, defaultValue })
  }

  override toString(): string {
    return `${this.field}`
  }
}

type ScalaCirceCodecArgs = {
  context: GenerateContextType
  destinationPath: string
  typeName: string
  fields: ScalaCirceField[]
  rest: ScalaCirceRest | undefined
}

/**
 * The encoder of a case class: a JSON object with an entry for each field
 * that has a value, and then each entry of the map of a class that has
 * one.
 *
 * ```scala
 * given Encoder.AsObject[Order] = Encoder.AsObject.instance: value =>
 *   JsonObject.fromIterable(
 *     List(
 *       Some("id" -> value.id.asJson),
 *       value.shipTo.map(item => "ship_to" -> item.asJson)
 *     ).flatten
 *   )
 * ```
 */
class ScalaCirceEncoder extends ScalaSnippet {
  typeName: string
  /** The entries of the object: the fields, and then the map of a class that has one. */
  entries: ScalaIndented

  constructor({ context, destinationPath, typeName, fields, rest }: ScalaCirceCodecArgs) {
    super({ context })

    this.typeName = typeName
    this.entries = new ScalaIndented(new ObjectEntries({ fields, rest }), { levels: 2 })

    this.register({
      imports: { 'io.circe': ['Encoder', 'JsonObject'], 'io.circe.syntax': ['*'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `given Encoder.AsObject[${this.typeName}] = Encoder.AsObject.instance: value =>
  JsonObject.fromIterable(
${this.entries}
  )`
  }
}

type ObjectEntriesArgs = {
  fields: ScalaCirceField[]
  rest: ScalaCirceRest | undefined
}

/**
 * What gives the entries of the JSON object that the encoder writes: the
 * entries of the fields, and then the entries of the map.
 *
 * ```scala
 * List( … ).flatten ++ value.additionalProperties.map((key, item) => key -> item.asJson)
 * ```
 */
class ObjectEntries {
  fieldEntries: FieldEntries
  restEntries: RestEntries | NoRestEntries

  constructor({ fields, rest }: ObjectEntriesArgs) {
    this.fieldEntries = new FieldEntries(fields)
    this.restEntries = rest === undefined ? new NoRestEntries() : rest.entries
  }

  toString(): string {
    return `${this.fieldEntries}${this.restEntries}`
  }
}

/**
 * The entries of the fields of a class, in the JSON object that the
 * encoder writes: one for each field that has a value.
 *
 * ```scala
 * List(
 *   Some("id" -> value.id.asJson),
 *   value.shipTo.map(item => "ship_to" -> item.asJson)
 * ).flatten
 * ```
 */
class FieldEntries {
  entries: ScalaIndented

  constructor(fields: ScalaCirceField[]) {
    this.entries = new ScalaIndented(
      ScalaList.toParameters(
        fields.map((field) => field.required ? new RequiredEntry(field) : new OptionalEntry(field)),
      ),
    )
  }

  toString(): string {
    return `List(
${this.entries}
).flatten`
  }
}

type EntryArgs = {
  key: string
  name: string
}

/**
 * The entry of a required field in the JSON object that the encoder
 * writes. It is always written. When the field can be `null`, its `None`
 * is written as `null`: `Some("line2" -> value.line2.asJson)`.
 */
class RequiredEntry {
  key: string
  name: string

  constructor({ key, name }: EntryArgs) {
    this.key = key
    this.name = name
  }

  toString(): string {
    return `Some(${toStringLiteral(this.key)} -> value.${this.name}.asJson)`
  }
}

/**
 * The entry of a field that is not required. It is left out when the
 * field is `None`: `value.shipTo.map(item => "ship_to" -> item.asJson)`.
 */
class OptionalEntry {
  key: string
  name: string

  constructor({ key, name }: EntryArgs) {
    this.key = key
    this.name = name
  }

  toString(): string {
    return `value.${this.name}.map(item => ${toStringLiteral(this.key)} -> item.asJson)`
  }
}

/**
 * The decoder of a case class: it reads each field from its key, and
 * fails at the first one that it cannot read.
 *
 * ```scala
 * given Decoder[Order] = Decoder.instance: cursor =>
 *   for
 *     id <- cursor.get[String]("id")
 *     shipTo <- cursor.get[Option[Address]]("ship_to")
 *   yield Order(id, shipTo)
 * ```
 *
 * A key that is absent and a key that is `null` both read as `None`. The
 * map of a class that has one is the last read.
 */
class ScalaCirceDecoder extends ScalaSnippet {
  typeName: string
  reads: ScalaIndented
  values: ScalaList

  constructor({ context, destinationPath, typeName, fields, rest }: ScalaCirceCodecArgs) {
    super({ context })

    this.typeName = typeName

    // A property named `cursor` would hide the cursor from the reads
    // after it, and one named `knownKeys` the keys from the read of the map.
    const names = new ScalaNameScope([CURSOR, KNOWN_KEYS])

    const reads = [
      ...fields.map((field) =>
        new ScalaCirceRead({ value: names.claim(field.name), key: field.key, type: field.type })
      ),
      ...[rest].flatMap((map) =>
        map === undefined ? [] : new ScalaCirceRestRead({ value: names.claim(map.name), type: map.type })
      ),
    ]

    this.reads = new ScalaIndented(ScalaList.toLines(reads), { levels: 2 })
    this.values = ScalaList.toArguments(reads.map((read) => read.value))

    this.register({ imports: { 'io.circe': ['Decoder'] }, destinationPath })
  }

  override toString(): string {
    return `given Decoder[${this.typeName}] = Decoder.instance: ${CURSOR} =>
  for
${this.reads}
  yield ${this.typeName}(${this.values})`
  }
}

type ScalaCirceReadArgs = {
  /** The name of the value that the read gives. */
  value: string
  key: string
  type: TypeSystemValue
}

/** One read of the decoder: `shipTo <- cursor.get[Option[Address]]("ship_to")`. */
class ScalaCirceRead {
  value: string
  key: string
  type: TypeSystemValue

  constructor({ value, key, type }: ScalaCirceReadArgs) {
    this.value = value
    this.key = key
    this.type = type
  }

  toString(): string {
    return `${this.value} <- ${CURSOR}.get[${this.type}](${toStringLiteral(this.key)})`
  }
}

type ScalaCirceRestArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
  /** The `additionalProperties` of the schema of the class. */
  schema: boolean | OasSchema | OasRef<'schema'> | undefined
  /** The Scala name of the field: unique in its class. */
  name: string
  /** Where the type of the values is written: the companion declares an inline type. */
  place: ScalaCircePlace
  /** The fields of the declared properties: the map holds every other key. */
  fields: ScalaCirceField[]
}

/**
 * The last field of a case class whose schema has `additionalProperties`:
 * a map of the keys that the class has no property for.
 *
 * ```scala
 * additionalProperties: Map[String, Long] = Map.empty
 * ```
 *
 * The encoder writes each entry of the map after the declared fields, and
 * the decoder reads each key that is not a declared one. An object then
 * keeps every key from the API to the next request.
 */
export class ScalaCirceRest extends ScalaSnippet {
  name: string
  type: ScalaCirceMap
  field: ScalaParameter
  /** The member of the companion that the decoder reads the declared keys from. */
  knownKeys: KnownKeys
  /** The entries of the map, in the JSON object that the encoder writes. */
  entries: RestEntries

  constructor(
    { context, generatorKey, destinationPath, schema, name, place, fields }: ScalaCirceRestArgs,
  ) {
    super({ context, generatorKey })

    this.name = name
    this.type = new ScalaCirceMap({ context, generatorKey, destinationPath, schema, place })
    this.field = new ScalaParameter({ name, type: this.type, defaultValue: new EmptyMap() })
    this.knownKeys = new KnownKeys(fields)
    this.entries = new RestEntries(name)
  }

  override toString(): string {
    return `${this.field}`
  }
}

/** The default of the map of a class: no entry. */
class EmptyMap {
  toString(): string {
    return 'Map.empty'
  }
}

/** The keys of the declared properties of a class: `private val knownKeys = Set("id", "ship_to")`. */
class KnownKeys {
  keys: ScalaList

  constructor(fields: ScalaCirceField[]) {
    this.keys = ScalaList.toArguments(fields.map((field) => new KeyLiteral(field.key)))
  }

  toString(): string {
    return `private val ${KNOWN_KEYS} = Set(${this.keys})`
  }
}

/** A key of the document, as a Scala string. */
class KeyLiteral {
  key: string

  constructor(key: string) {
    this.key = key
  }

  toString(): string {
    return toStringLiteral(this.key)
  }
}

/** The entries of the map of a class, after the entries of the fields in the JSON object that the encoder writes. */
class RestEntries {
  name: string

  constructor(name: string) {
    this.name = name
  }

  toString(): string {
    return ` ++ value.${this.name}.map((key, item) => key -> item.asJson)`
  }
}

/** A class with no map: the fields give every entry of the JSON object. */
class NoRestEntries {
  toString(): string {
    return ''
  }
}

type ScalaCirceRestReadArgs = {
  /** The name of the value that the read gives. */
  value: string
  type: ScalaCirceMap
}

/**
 * The read of the map of a class: the JSON object with no declared key,
 * as the map.
 */
class ScalaCirceRestRead {
  value: string
  type: ScalaCirceMap

  constructor({ value, type }: ScalaCirceRestReadArgs) {
    this.value = value
    this.type = type
  }

  toString(): string {
    return `${this.value} <- Decoder.decodeJsonObject(${CURSOR}).flatMap(_.filterKeys(!${KNOWN_KEYS}(_)).toJson.as[${this.type}])`
  }
}
