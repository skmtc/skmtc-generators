import { PySnippet, PySubscript, toStringLiteral } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** A value of an enum. `null` is a member of an OpenAPI 3.1 enum. */
export type EnumValue = string | number | boolean | null

type TypedDictLiteralArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  values: EnumValue[]
}

/** An enum: `Literal["pending", "shipped"]`, `Literal[True]`, `Literal[1, 2]`. */
export class TypedDictLiteral extends PySnippet {
  annotation: PySubscript

  constructor({ context, destinationPath, values }: TypedDictLiteralArgs) {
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

/** One member of an enum, as Python writes it. */
class LiteralValue {
  value: EnumValue

  constructor(value: EnumValue) {
    this.value = value
  }

  toString(): string {
    switch (typeof this.value) {
      case 'string':
        return toStringLiteral(this.value)
      case 'boolean':
        return this.value ? 'True' : 'False'
      case 'number':
        return `${this.value}`
      default:
        return 'None'
    }
  }
}
