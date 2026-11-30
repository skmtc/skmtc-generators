import { isEmpty } from '@skmtc/core'
import { PyClassValue, PySnippet } from '@skmtc/lang-python'
import type {
  GenerateContextType,
  GeneratorKey,
  OasObject,
  TypeSystemValue,
} from '@skmtc/core'
import { BASE_MODEL_PATH } from './base.ts'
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
 *     ship_to: Address | None = Field(default=None, alias="shipTo")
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

    const { properties, required = [], additionalProperties } = objectSchema

    // `properties` is `null` on a nullable object with a `null` default.
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new PydanticField({
        context,
        destinationPath,
        key,
        property,
        required: required.includes(key),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    // Only a schema gives the extra fields a type. With `true`, an empty
    // schema or no keyword, the base model keeps them as they are.
    this.extraFields = typeof additionalProperties !== 'object' ||
        isEmpty(additionalProperties)
      ? undefined
      : new PydanticExtraFields({
        context,
        generatorKey,
        destinationPath,
        schema: additionalProperties,
      })

    this.value = new PyClassValue({
      bases: ['BaseModel'],
      description: objectSchema.description,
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
