import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasRef } from '@skmtc/core/OasRef'
import { BloodJsonProjection } from '@skmtc/gen-blood-json'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { EnumParameterValueBase, type EnumParameterValueParams } from './base.ts'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'

type EnumParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: OasRef<'schema'>
}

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

    // The first parameter of an enum makes its text form. An insert is made once.
    context.insert({ projection: EnumParameterValue, params: { name: this.name } })
  }

  override toString(): string {
    return this.name
  }
}

/**
 * How an enum is read from the text of a parameter and written to it. The
 * text is the JSON string of the value with no quotes, so the model stays
 * the one place that names the values.
 */
class EnumParameterValue extends EnumParameterValueBase {
  expected: BloodStringLiteral

  constructor(args: ParamsProjectionConstructorArgs<EnumParameterValueParams>) {
    super(args)

    this.expected = new BloodStringLiteral(args.params.name)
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
