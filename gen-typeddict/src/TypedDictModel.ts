import {
  PyCall,
  PyClassValue,
  PyDict,
  PyDictEntry,
  PyDocstring,
  PySnippet,
  toStringLiteral,
} from '@skmtc/lang-python'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { toProse } from '@skmtc/core/toProse'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { type ModelKind, toModelKind } from './base.ts'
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
 * It has two forms. `kind` says which one fits the keys, and `form` holds
 * it:
 *
 * ```python
 * class OrderTypedDict(TypedDict):             # each key is a Python name
 *     id: str
 *     shipTo: NotRequired[AddressTypedDict]
 *
 * OrderTypedDict = TypedDict("OrderTypedDict", {"first-name": "str"})   # a key is not
 * ```
 *
 * A key keeps its name on the wire: a `TypedDict` describes the dict
 * itself, and has no alias.
 */
export class TypedDictModel extends PySnippet {
  fields: TypedDictField[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  kind: ModelKind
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

    const { properties, required, description } = objectSchema

    this.fields = Object.entries(properties).map(([key, property]) =>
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

    this.kind = toModelKind(this.fields.map((field) => field.key))

    this.form = this.kind === 'class'
      ? new ClassForm({ fields: this.fields, description })
      : new FunctionalForm({ name, fields: this.fields, description })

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
 * One property of a model: its key, its type, whether it is required, and
 * its description. Each form writes it in its own way.
 */
export class TypedDictField extends PySnippet {
  key: string
  type: TypeSystemValue
  required: boolean
  description: Maybe<string>

  constructor(
    { context, destinationPath, key, property, required }: TypedDictFieldArgs,
  ) {
    super({ context })

    this.key = key
    this.required = required
    // A reference holds the raw text that the document gives next to it, so
    // `toProse` trims it and drops an empty one. A schema holds a `Maybe`. A
    // custom value has no description.
    this.description = property.isRef()
      ? toProse(property.description)
      : 'description' in property
      ? property.description
      : nothing

    this.type = toTypedDictType({
      destinationPath,
      schema: property,
      required: true,
      context,
    })

    if (!required) {
      this.register({ imports: { typing: ['NotRequired'] }, destinationPath })
    }
  }
}

/**
 * A key of the class form, with its description below it:
 *
 * ```python
 * shipTo: NotRequired[AddressTypedDict]
 * """Where the order goes."""
 * ```
 */
class ClassMember {
  key: string
  type: TypeSystemValue
  required: boolean
  docstring: Maybe<PyDocstring>

  constructor({ key, type, required, description }: TypedDictField) {
    this.key = key
    this.type = type
    this.required = required
    this.docstring = description.map((text) => new PyDocstring(text))
  }

  toString(): string {
    return this.required
      ? `${this.key}: ${this.type}
${this.docstring}`
      : `${this.key}: NotRequired[${this.type}]
${this.docstring}`
  }
}

type FormArgs = {
  fields: TypedDictField[]
  description: Maybe<string>
}

/** The class form: what follows `class OrderTypedDict`. */
class ClassForm {
  value: PyClassValue

  constructor({ fields, description }: FormArgs) {
    this.value = new PyClassValue({
      bases: ['TypedDict'],
      // `PyClassValue` takes the text itself, or `undefined` for none.
      description: description.valueOr(undefined),
      members: fields.map((field) => new ClassMember(field)),
    })
  }

  toString(): string {
    return `${this.value}`
  }
}

/**
 * The type of a key of the functional form: `"str"`,
 * `NotRequired["NodeTypedDict"]`.
 *
 * The functional form is a call, so Python reads each type when the module
 * loads. A type that names a model of a cycle, or the model itself, is not
 * defined then. As a string, the type is read only when a type checker or
 * `typing.get_type_hints` asks for it. `NotRequired` stays outside the
 * string: `TypedDict` reads it when the call runs, for `__required_keys__`.
 */
class QuotedType {
  type: TypeSystemValue
  required: boolean

  constructor({ type, required }: TypedDictField) {
    this.type = type
    this.required = required
  }

  toString(): string {
    const quoted = toStringLiteral(`${this.type}`)

    return this.required ? quoted : `NotRequired[${quoted}]`
  }
}

/**
 * The functional form: what follows `OrderTypedDict = `, with the
 * description of the model below the assignment. It is for a model with a
 * key that Python cannot write as a name. A key has no place for its own
 * description in this form.
 */
class FunctionalForm {
  call: PyCall
  docstring: Maybe<PyDocstring>

  constructor({ name, fields, description }: FormArgs & { name: string }) {
    this.call = new PyCall({
      callee: 'TypedDict',
      args: [
        toStringLiteral(name),
        new PyDict(
          fields.map((field) =>
            new PyDictEntry({ key: field.key, value: new QuotedType(field) })
          ),
        ),
      ],
    })

    this.docstring = description.map((text) => new PyDocstring(text))
  }

  toString(): string {
    return `${this.call}
${this.docstring}`
  }
}
