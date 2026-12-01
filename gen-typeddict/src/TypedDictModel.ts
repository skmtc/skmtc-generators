import {
  PyCall,
  PyClassValue,
  PyDict,
  PyDictEntry,
  type PyEntityType,
  PySnippet,
  PySubscript,
  toStringLiteral,
} from '@skmtc/lang-python'
import type {
  CustomValue,
  GenerateContextType,
  GeneratorKey,
  OasObject,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { isClassKey } from './base.ts'
import { toTypedDictType } from './TypedDict.ts'

type TypedDictModelArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the definition. The functional form writes it a second time. */
  name: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a `TypedDict` is declared.
 *
 * It has two forms, and `form` holds the one that fits the keys:
 *
 * ```python
 * class OrderDict(TypedDict):                  # each key is a Python name
 *     id: str
 *     shipTo: NotRequired[AddressDict]
 *
 * OrderDict = TypedDict("OrderDict", {"first-name": str})   # a key is not
 * ```
 *
 * A key keeps its name on the wire: a `TypedDict` describes the dict
 * itself, and has no alias.
 */
export class TypedDictModel extends PySnippet {
  fields: TypedDictField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  form: ClassForm | FunctionalForm

  constructor(
    { context, generatorKey, destinationPath, name, objectSchema }:
      TypedDictModelArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [], description } = objectSchema

    // `properties` is `null` on a nullable object with a `null` default.
    this.fields = Object.entries(properties ?? {}).map(([key, property]) =>
      new TypedDictField({
        context,
        destinationPath,
        key,
        property,
        // One type serves the request and the response. A `readOnly` key
        // is in responses only and a `writeOnly` one in requests only, so
        // neither can be required in the type.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.fields.map((field) => [field.key, field.type]),
    )

    this.form = this.fields.every((field) => isClassKey(field.key))
      ? new ClassForm({ fields: this.fields, description })
      : new FunctionalForm({ name, fields: this.fields })

    this.register({
      imports: { __future__: ['annotations'], typing: ['TypedDict'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.form}`
  }
}

type TypedDictFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a model: its key, and its type. A key that can be
 * absent has `NotRequired[…]` around its type.
 */
export class TypedDictField extends PySnippet {
  key: string
  type: TypeSystemValue
  annotation: TypeSystemValue | PySubscript

  constructor(
    { context, destinationPath, key, property, required }: TypedDictFieldArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toTypedDictType({
      destinationPath,
      schema: property,
      required: true,
      context,
    })

    this.annotation = required
      ? this.type
      : new PySubscript({ value: 'NotRequired', items: [this.type] })

    if (!required) {
      this.register({ imports: { typing: ['NotRequired'] }, destinationPath })
    }
  }

  /** The field in the class form. The functional form reads `key` and `annotation`. */
  override toString(): string {
    return `${this.key}: ${this.annotation}`
  }
}

type ClassFormArgs = {
  fields: TypedDictField[]
  description: string | undefined
}

/** The class form: what follows `class OrderDict`. */
class ClassForm {
  kind: PyEntityType = 'class'
  value: PyClassValue

  constructor({ fields, description }: ClassFormArgs) {
    this.value = new PyClassValue({
      bases: ['TypedDict'],
      description,
      members: fields,
    })
  }

  toString(): string {
    return `${this.value}`
  }
}

type FunctionalFormArgs = {
  name: string
  fields: TypedDictField[]
}

/**
 * The functional form: what follows `OrderDict = `. It is for a model
 * with a key that Python cannot write as a name.
 */
class FunctionalForm {
  kind: PyEntityType = 'variable'
  call: PyCall

  constructor({ name, fields }: FunctionalFormArgs) {
    this.call = new PyCall({
      callee: 'TypedDict',
      args: [
        toStringLiteral(name),
        new PyDict(
          fields.map(({ key, annotation }) =>
            new PyDictEntry({ key, value: annotation })
          ),
        ),
      ],
    })
  }

  toString(): string {
    return `${this.call}`
  }
}
