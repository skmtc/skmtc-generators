import { PyClassValue, PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BASE_MODEL_PATH, FieldNames } from './base.ts'
import { PydanticExtraFields } from './PydanticExtraFields.ts'
import { PydanticField } from './PydanticField.ts'

type PydanticModelArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a class is declared: what follows
 * `class Order`.
 *
 * ```python
 * class Order(BaseModel):
 *     """An order."""
 *     id: str
 *     ship_to: Address | None = Field(default=None, validation_alias="shipTo", serialization_alias="shipTo")
 * ```
 *
 * `BaseModel` is the project's own, from a hand-written module: the
 * pydantic config is the same for every document, so it is not generated.
 */
export class PydanticModel extends PySnippet {
  fields: PydanticField[]
  extraFields: PydanticExtraFields | undefined
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  value: PyClassValue

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: PydanticModelArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required, additionalProperties } = objectSchema

    this.fields = new FieldNames(Object.keys(properties)).all.map((
      { key, name },
    ) =>
      new PydanticField({
        context,
        destinationPath,
        key,
        name,
        property: properties[key],
        // One class serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the class.
        required: required.includes(key) &&
          !properties[key].isReadOnly() &&
          !properties[key].isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.extraFields = additionalProperties
      ? new PydanticExtraFields({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })
      : undefined

    this.value = new PyClassValue({
      bases: ['BaseModel'],
      // `PyClassValue` takes the text itself, or `undefined` for none.
      description: objectSchema.description.valueOr(undefined),
      members: [...this.fields, this.extraFields],
    })

    this.register({
      imports: {
        __future__: ['annotations'],
        [BASE_MODEL_PATH]: ['BaseModel'],
      },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}
