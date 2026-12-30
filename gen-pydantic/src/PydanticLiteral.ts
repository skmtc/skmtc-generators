import { PySnippet, PySubscript, toStringLiteral } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import { BASE_MODEL_PATH } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** A value of an enum. `null` is a member of an OpenAPI 3.1 enum. */
export type EnumValue = string | number | boolean | null

type PydanticLiteralArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  values: EnumValue[]
}

/** An enum: `Literal["pending", "shipped"]`, `Literal[True]`, `Literal[1, 2]`. */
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

type PydanticExactLiteralArgs = PydanticLiteralArgs & {
  /** The alias of the hand-written base module that holds the check. */
  alias: 'ExactBool' | 'ExactInt'
}

/**
 * An enum of booleans or of integers: `ExactBool[Literal[True]]`,
 * `ExactInt[Literal[1, 2]]`.
 *
 * Python sees `True`, `1` and `1.0` as equal, and pydantic takes one for
 * another in a `Literal`. In a union, a plain `Literal[False]` would then
 * turn a valid `0` into `False`. The alias adds a check of the type of the
 * value. A type checker reads the alias as its `Literal`.
 */
export class PydanticExactLiteral extends PySnippet {
  annotation: PySubscript

  constructor(
    { context, destinationPath, values, alias }: PydanticExactLiteralArgs,
  ) {
    super({ context })

    this.annotation = new PySubscript({
      value: alias,
      items: [new PydanticLiteral({ context, destinationPath, values })],
    })

    this.register({ imports: { [BASE_MODEL_PATH]: [alias] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
