import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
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
import { toFieldName, toPropertyTypeName } from './base.ts'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { CompanionScope } from './ScalaCirceScope.ts'

/** The name of the value that the decoder reads from. No value that it reads gets this name. */
const CURSOR = 'cursor'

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
 * The codecs are written out, and not derived: the key on the wire then
 * differs from the name of the field where it must (`ship_to`, `type`),
 * and a class has no limit that derivation adds.
 *
 * The decoder leaves out a key that the class has no field for, so a
 * class reads an object with `additionalProperties` and keeps its
 * declared properties only.
 *
 * The type of an inline property (an object with properties, or an enum)
 * is declared in the companion, after the codecs.
 */
export class ScalaCirceClass extends ScalaSnippet {
  fields: ScalaCirceField[]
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
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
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

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.doc = new ScalaDoc({ description: objectSchema.description, params: this.fields })
    this.parameters = new ScalaCaseClass(this.fields)

    this.companion = new ScalaObject({
      name: typeName,
      members: [
        new ScalaCirceEncoder({ context, destinationPath, typeName, fields: this.fields }),
        new ScalaCirceDecoder({ context, destinationPath, typeName, fields: this.fields }),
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
 * A field that can be absent is `None` when the caller gives no value.
 * The description of the property is a `@param` line in the comment of
 * the class.
 */
class ScalaCirceField extends ScalaSnippet {
  key: string
  name: string
  required: boolean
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
    this.description = 'description' in property ? property.description : undefined

    this.type = toScalaCirceValue(place)({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.field = new ScalaParameter({ name, type: this.type, required })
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
}

/**
 * The encoder of a case class: a JSON object with an entry for each field
 * that has a value.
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
  entries: ScalaIndented

  constructor({ context, destinationPath, typeName, fields }: ScalaCirceCodecArgs) {
    super({ context })

    this.typeName = typeName

    this.entries = new ScalaIndented(
      ScalaList.toParameters(
        fields.map((field) => field.required ? new RequiredEntry(field) : new OptionalEntry(field)),
      ),
      { levels: 3 },
    )

    this.register({
      imports: { 'io.circe': ['Encoder', 'JsonObject'], 'io.circe.syntax': ['*'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `given Encoder.AsObject[${this.typeName}] = Encoder.AsObject.instance: value =>
  JsonObject.fromIterable(
    List(
${this.entries}
    ).flatten
  )`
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
    this.key = toStringLiteral(key)
    this.name = name
  }

  toString(): string {
    return `Some(${this.key} -> value.${this.name}.asJson)`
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
    this.key = toStringLiteral(key)
    this.name = name
  }

  toString(): string {
    return `value.${this.name}.map(item => ${this.key} -> item.asJson)`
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
 * A key that is absent and a key that is `null` both read as `None`.
 */
class ScalaCirceDecoder extends ScalaSnippet {
  typeName: string
  reads: ScalaIndented
  values: ScalaList

  constructor({ context, destinationPath, typeName, fields }: ScalaCirceCodecArgs) {
    super({ context })

    this.typeName = typeName

    // A property named `cursor` would hide the cursor from the reads after it.
    const names = new ScalaNameScope([CURSOR])

    const reads = fields.map((field) =>
      new ScalaCirceRead({ value: names.claim(field.name), key: field.key, type: field.type })
    )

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
    this.key = toStringLiteral(key)
    this.type = type
  }

  toString(): string {
    return `${this.value} <- ${CURSOR}.get[${this.type}](${this.key})`
  }
}
