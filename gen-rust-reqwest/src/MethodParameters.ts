import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toRsSerdeType } from '@skmtc/gen-rust-serde'
import { createStruct } from '@skmtc/lang-rust/createIdentifier'
import { RsAttribute, RsNameValue } from '@skmtc/lang-rust/RsAttribute'
import { RsParameter } from '@skmtc/lang-rust/RsFunction'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsField, RsStruct } from '@skmtc/lang-rust/RsStruct'
import type { NamedParameter } from './OperationParameters.ts'
import { ParametersStep } from './RequestSteps.ts'

type TypedParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final Rust name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `pet_id: i64`, `body: NewPet`.
 *
 * Its type is the one that gen-rust-serde writes for the schema, so a
 * `$ref` is the name of its model, and a body that can be absent is an
 * `Option`.
 */
export class TypedParameter extends RsSnippet {
  parameter: RsParameter

  constructor(
    { context, destinationPath, name, schema, required }: TypedParameterArgs,
  ) {
    super({ context })

    this.parameter = new RsParameter({
      name,
      type: toRsSerdeType({ schema, required, destinationPath, context }),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ParametersStructArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The parameter of the method that takes the struct: `query`, `headers`. */
  parameterName: string
  /** The name of the struct: `GetApiPetsQuery`. */
  name: string
  /** What the struct holds, as a reader writes it: `query parameters`, `headers`. */
  label: string
  /** The method that takes the struct, as a reader writes it: `PetsApi::get_api_pets`. */
  methodPath: string
  parameters: NamedParameter[]
}

/**
 * The query parameters of a method, or its headers: a struct with a field
 * for each, declared beside the method. It renders the parameter that
 * takes it, and holds the call of the request that reads it.
 *
 * ```rust
 * /// The query parameters of `PetsApi::get_api_pets`.
 * #[derive(Debug, Clone, Default, Serialize)]
 * pub struct GetApiPetsQuery {
 *     #[serde(rename = "limit")]
 *     pub limit: Option<i64>,
 * }
 * ```
 *
 * The hand-written client reads the struct through serde: the name of a
 * field on the wire is its `rename`, and a field that is `None` is not
 * sent.
 */
export class ParametersStruct extends RsSnippet {
  parameter: RsParameter
  /** The call of the request that reads the struct: `.query(&query)`. */
  step: ParametersStep

  constructor(
    {
      context,
      destinationPath,
      parameterName,
      name,
      label,
      methodPath,
      parameters,
    }: ParametersStructArgs,
  ) {
    super({ context })

    this.parameter = new RsParameter({ name: parameterName, type: name })
    this.step = new ParametersStep(parameterName)

    this.defineAndRegister({
      identifier: createStruct(name),
      value: new ParametersDeclaration({
        context,
        description: new ParametersDescription({ label, methodPath }),
        // A struct with a required field has no value that is the default
        // of each field: the type of the field can be an enum.
        hasDefault: parameters.every(({ parameter }) =>
          parameter.required !== true
        ),
        fields: parameters.map((named) =>
          new ParameterField({ context, destinationPath, named })
        ),
      }),
      destinationPath,
    })

    this.register({ imports: { serde: ['Serialize'] }, destinationPath })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ParametersDescriptionArgs = {
  label: string
  methodPath: string
}

/** The comment above a parameters struct. */
class ParametersDescription {
  label: string
  methodPath: string

  constructor({ label, methodPath }: ParametersDescriptionArgs) {
    this.label = label
    this.methodPath = methodPath
  }

  toString(): string {
    return `The ${this.label} of \`${this.methodPath}\`.`
  }
}

type ParametersDeclarationArgs = {
  context: GenerateContextType
  description: ParametersDescription
  hasDefault: boolean
  fields: ParameterField[]
}

/** What follows the name of a parameters struct, with the comment and the attributes above it. */
class ParametersDeclaration extends RsSnippet {
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: ParametersDescription
  attributes: RsAttribute[]
  value: RsStruct

  constructor(
    { context, description, hasDefault, fields }: ParametersDeclarationArgs,
  ) {
    super({ context })

    this.description = description

    this.attributes = [
      new RsAttribute({
        name: 'derive',
        arguments: [
          'Debug',
          'Clone',
          hasDefault ? 'Default' : undefined,
          'Serialize',
        ],
      }),
    ]

    this.value = new RsStruct(fields)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ParameterFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  named: NamedParameter
}

/**
 * One field of a parameters struct. Its type is the one that
 * gen-rust-serde writes for the schema of the parameter, so a parameter
 * that can be absent is an `Option`.
 */
class ParameterField extends RsSnippet {
  type: TypeSystemValue
  field: RsField

  constructor({ context, destinationPath, named }: ParameterFieldArgs) {
    super({ context })

    const { parameter, name } = named

    this.type = toRsSerdeType({
      schema: parameter.toSchema(),
      required: parameter.required === true,
      destinationPath,
      context,
    })

    this.field = new RsField({
      name,
      type: this.type,
      description: parameter.description,
      attributes: [
        new RsAttribute({
          name: 'serde',
          arguments: [
            new RsNameValue({ name: 'rename', value: parameter.name }),
          ],
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}
