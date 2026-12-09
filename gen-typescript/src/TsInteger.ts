import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { Maybe } from '@skmtc/core/Nothing'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GenerateContextType } from '@skmtc/core/generate'

type TsIntegerArgs = {
  context: GenerateContextType
  integerSchema: OasInteger
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsInteger extends TsSnippet {
  type = 'integer' as const
  modifiers: Modifiers
  format: Maybe<'int32' | 'int64'>
  enums: Maybe<number[] | (number | null)[]>

  constructor({ context, integerSchema, generatorKey, modifiers }: TsIntegerArgs) {
    super({ context, generatorKey, stackTrail: integerSchema.stackTrail.clone() })

    this.format = integerSchema.format
    this.enums = integerSchema.enums
    this.modifiers = modifiers
  }

  override toString(): string {
    return applyModifiers(toContent(this), this.modifiers)
  }

}

const toContent = ({ enums }: Pick<TsInteger, 'enums'>): string =>
  enums
    .map((members: Array<number | null>) => {
      // As in TsString: the nullable modifier adds `| null`, so the union
      // lists the numbers. Joined with the `null`, `[1, null]` gave
      // `1 |  | null`, and an empty `enum: []` gave no type at all. Neither
      // parses. An empty list accepts nothing.
      const values = members.filter((value): value is number => value !== null)

      if (values.length === 0) {
        return members.includes(null) ? 'null' : 'never'
      }

      return values.join(' | ')
    })
    .valueOr('number')
