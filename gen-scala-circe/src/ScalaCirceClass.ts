import type { CustomValue } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ScalaCaseClass, ScalaField } from '@skmtc/lang-scala/ScalaCaseClass'
import { ScalaIndented } from '@skmtc/lang-scala/ScalaIndented'
import { ScalaList } from '@skmtc/lang-scala/ScalaList'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaObject } from '@skmtc/lang-scala/ScalaObject'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import { toFieldName } from './base.ts'
import { toScalaCirceType } from './ScalaCirce.ts'

/** The name of the value that the decoder reads from. No value that it reads gets this name. */
const CURSOR = 'cursor'

type ScalaCirceClassArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
  /** The name of the case class that the declaration declares. */
  typeName: string
}

/**
 * An object with properties, as a case class is declared: what follows
 * `final case class Order`.
 *
 * ```scala
 * (
 *   /** The id of the order. *\/
 *   id: String,
 *   shipTo: Option[Address] = None
 * )
 *
 * object Order:
 *   given Encoder.AsObject[Order] = …
 *
 *   given Decoder[Order] = …
 * ```
 *
 * The codecs are written out, and not derived: the key on the wire then
 * differs from the name of the field where it must (`ship_to`, `type`),
 * and a class has no limit that derivation adds.
 *
 * The decoder leaves out a key that the class has no field for, so a
 * class reads an object with `additionalProperties` and keeps its
 * declared properties only.
 */
export class ScalaCirceClass extends ScalaSnippet {
  fields: ScalaCirceField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: Scala's definition reads it here.
  description: string | undefined
  parameters: ScalaCaseClass
  companion: ScalaObject

  constructor(
    { context, generatorKey, destinationPath, objectSchema, typeName }: ScalaCirceClassArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [] } = objectSchema

    this.description = objectSchema.description

    // Two keys can give one Scala name (`user-id` and `user_id`), and a
    // case class cannot have two fields of one name.
    const names = new ScalaNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new ScalaCirceField({
        context,
        destinationPath,
        key,
        name: names.claim(toFieldName(key)),
        property,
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

    this.parameters = new ScalaCaseClass(this.fields)

    this.companion = new ScalaObject({
      name: typeName,
      members: [
        new ScalaCirceEncoder({ context, destinationPath, typeName, fields: this.fields }),
        new ScalaCirceDecoder({ context, destinationPath, typeName, fields: this.fields }),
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
}

/**
 * One property of a case class: its field.
 *
 * ```scala
 * /** Where the order goes. *\/
 * shipTo: Option[Address] = None
 * ```
 *
 * A field that can be absent is `None` when the caller gives no value.
 */
class ScalaCirceField extends ScalaSnippet {
  key: string
  name: string
  required: boolean
  type: TypeSystemValue
  field: ScalaField

  constructor(
    { context, destinationPath, key, name, property, required }: ScalaCirceFieldArgs,
  ) {
    super({ context })

    this.key = key
    this.name = name
    this.required = required

    this.type = toScalaCirceType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.field = new ScalaField({
      name,
      type: this.type,
      defaultValue: required ? undefined : 'None',
      description: 'description' in property ? property.description : undefined,
    })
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
      ScalaList.toParameters(fields.map((field) => new ScalaCirceEntry(field))),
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

type ScalaCirceEntryArgs = {
  key: string
  name: string
  required: boolean
}

/**
 * One entry of the JSON object that the encoder writes.
 *
 * - A required field is always written. When it can be `null`, its
 *   `None` is written as `null`: `Some("line2" -> value.line2.asJson)`.
 * - A field that is not required is left out when it is `None`:
 *   `value.shipTo.map(item => "ship_to" -> item.asJson)`.
 */
class ScalaCirceEntry {
  key: string
  name: string
  required: boolean

  constructor({ key, name, required }: ScalaCirceEntryArgs) {
    this.key = toStringLiteral(key)
    this.name = name
    this.required = required
  }

  toString(): string {
    return this.required
      ? `Some(${this.key} -> value.${this.name}.asJson)`
      : `value.${this.name}.map(item => ${this.key} -> item.asJson)`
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
