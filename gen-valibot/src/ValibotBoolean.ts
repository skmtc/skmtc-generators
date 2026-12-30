import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ValibotBooleanArgs = {
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
  /** The boolean schema: its `enums`, and the node for fine-grained attribution. */
  schema: OasBoolean
}

export class ValibotBoolean extends TsSnippet {
  type = 'boolean' as const
  modifiers: Modifiers
  enums: Maybe<boolean[] | (boolean | null)[]>

  constructor({ context, generatorKey, destinationPath, modifiers, schema }: ValibotBooleanArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.enums = schema.enums

    this.register({ imports: { valibot: [{ '*': 'v' }] }, destinationPath })
  }

  override toString(): string {
    // `enum: [true]` is the literal `true`, as gen-typescript types it; a
    // recursive model's `v.GenericSchema<T>` annotation checks this schema
    // against that type. `enum: [true, false]` says no more than a boolean.
    // A `null` among the values comes with `nullable`, which
    // `applyModifiers` renders, as in `toNumberEnum`. An empty `enum: []`
    // accepts nothing.
    const literal = this.enums.map((members: Array<boolean | null>) => {
      const values = members.filter((value): value is boolean => value !== null)

      if (values.length === 0) {
        return members.includes(null) ? 'v.null()' : 'v.never()'
      }

      return values.length === 1 ? `v.literal(${values[0]})` : nothing
    })

    return applyModifiers(literal.valueOr('v.boolean()'), this.modifiers)
  }
}
