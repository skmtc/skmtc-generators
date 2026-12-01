import { PySnippet, PySubscript, toStringLiteral } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core'

type EnumValue = string | number | boolean | null

type PydanticLiteralArgs = {
  context: GenerateContextType
  destinationPath: string
  values: EnumValue[]
}

/**
 * An enum: `Literal["pending", "shipped"]`. `PydanticCheckedLiteral` adds
 * a check to one of booleans or integers.
 */
export class PydanticLiteral extends PySnippet {
  annotation: PySubscript

  constructor({ context, destinationPath, values }: PydanticLiteralArgs) {
    super({ context })

    this.annotation = new PySubscript({
      value: 'Literal',
      items: values.map((value) => new LiteralValue(value)),
    })

    this.register({ imports: { typing: ['Literal'] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** One member of an enum. `null` is a member of an enum that can be `null`. */
class LiteralValue {
  value: EnumValue

  constructor(value: EnumValue) {
    this.value = value
  }

  toString(): string {
    switch (this.value) {
      case null:
        return 'None'
      case true:
        return 'True'
      case false:
        return 'False'
      default:
        return typeof this.value === 'string'
          ? toStringLiteral(this.value)
          : `${this.value}`
    }
  }
}
