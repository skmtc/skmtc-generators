import {
  GoField,
  GoNameScope,
  GoSnippet,
  GoStruct,
  GoTag,
  isJsonTagName,
} from '@skmtc/lang-go'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toFieldName } from './base.ts'
import { toGoJsonType } from './GoJson.ts'

type GoJsonStructArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a struct is declared: what follows
 * `type Order `.
 *
 * ```go
 * struct {
 * 	// The id of the order.
 * 	ID string `json:"id"`
 * 	ShipTo *Address `json:"shipTo,omitzero"`
 * }
 * ```
 *
 * `encoding/json` leaves out a key that the struct has no field for, so a
 * struct reads an object with `additionalProperties` and keeps its
 * declared properties only.
 */
export class GoJsonStruct extends GoSnippet {
  fields: GoJsonField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The comment above the declaration: Go's definition reads it here.
  description: string | undefined
  value: GoStruct

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: GoJsonStructArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required } = objectSchema

    // Go's definition reads a string, or `undefined` for none.
    this.description = objectSchema.description.valueOr(undefined)

    // `encoding/json` reads a name from a tag only when it has letters,
    // digits, spaces and common signs. For any other name it uses the Go
    // name of the field, with no error.
    const unreadable = Object.keys(properties).find((key) => !isJsonTagName(key))

    if (unreadable !== undefined) {
      throw new Error(
        `${objectSchema.stackTrail.toSchemaPointer()} has the property ${
          JSON.stringify(unreadable)
        }, which encoding/json cannot read from a struct tag: the name is empty, or it has a character that is not a letter, a digit, a space or a common sign. Give the property another name with an overlay, or clone the generator and write the marshal code for it.`,
      )
    }

    // Two keys can give one Go name (`user-id` and `user_id`), and a
    // struct cannot have two fields of one name.
    const names = new GoNameScope()

    this.fields = Object.entries(properties).map(([key, property]) =>
      new GoJsonField({
        context,
        destinationPath,
        key,
        name: names.claim(toFieldName(key)),
        property,
        // One struct serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the struct.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.value = new GoStruct(this.fields)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type GoJsonFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Go name: from `toFieldName`, and unique in its struct. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a struct: its field, with the key on the wire in the
 * tag.
 *
 * ```go
 * // Where the order goes.
 * ShipTo *Address `json:"shipTo,omitzero"`
 * ```
 *
 * A field that can be absent has `omitzero`: `encoding/json` then leaves
 * out a `nil` pointer, a `nil` slice or map and a zero `time.Time`, and
 * writes an empty slice as `[]`.
 */
class GoJsonField extends GoSnippet {
  key: string
  type: TypeSystemValue
  field: GoField

  constructor(
    { context, destinationPath, key, name, property, required }: GoJsonFieldArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toGoJsonType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.field = new GoField({
      name,
      type: this.type,
      // A reference holds the text that the document gives next to it, and a
      // schema holds a `Maybe`. A custom value has no description. `GoField`
      // takes a string, or `undefined` for none.
      description: (property.isRef()
        ? Maybe.fromUndefined(property.description)
        : 'description' in property
        ? property.description
        : nothing).valueOr(undefined),
      tags: [
        new GoTag({ key: 'json', name: key, options: required ? [] : ['omitzero'] }),
      ],
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}
