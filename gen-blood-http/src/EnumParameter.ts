import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasRef } from '@skmtc/core/OasRef'
import { BloodJsonProjection } from '@skmtc/gen-blood-json'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { createImpl } from '@skmtc/lang-blood/createIdentifier'
import { toParameterValuesPath } from './base.ts'

type EnumParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: OasRef<'schema'>
}

/** The trait of a type that a URL or a header can hold. */
const PARAMETER_TRAIT = 'http.ParamValue'

/**
 * An enum of the document as the type of a parameter: the name of its model.
 *
 * The model says how it is JSON. The first parameter of the enum registers
 * how it is text (`EnumParameterValue`), in one file for every enum.
 */
export class EnumParameter extends BloodSnippet {
  name: string

  constructor({ context, destinationPath, ref }: EnumParameterArgs) {
    super({ context })

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: BloodJsonProjection,
      variant: 'main',
    }).settings.identifier.name

    const exportPath = toParameterValuesPath(context)
    const identifier = createImpl(PARAMETER_TRAIT, this.name)

    const found = context.findDefinition({
      name: identifier.declarationKey(),
      exportPath,
    })

    if (found === undefined) {
      this.defineAndRegister({
        identifier,
        value: new EnumParameterValue({ context, name: this.name }),
        destinationPath: exportPath,
      })
    }
  }

  override toString(): string {
    return this.name
  }
}

type EnumParameterValueArgs = {
  context: GenerateContextType
  name: string
}

/**
 * How an enum is read from the text of a parameter and written to it. The
 * text is the JSON string of the value with no quotes, so the model stays
 * the one place that names the values.
 */
class EnumParameterValue extends BloodSnippet {
  expected: BloodStringLiteral

  constructor({ context, name }: EnumParameterValueArgs) {
    super({ context })

    this.expected = new BloodStringLiteral(name)
  }

  override toString(): string {
    return `{
    fn from_param(value: str) -> Self fails { http.ParamError } {
        std.json.decode(std.json.encode(value)) ?? fail http.ParamError.InvalidValue { text: value.clone(), expected: ${this.expected} }
    }

    fn write_param(value: Self, mut out: str) {
        out.push(std.json.decode<str>(std.json.encode(value)) ?? "")
    }
}`
  }
}
