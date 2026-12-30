import { TsSnippet } from '@skmtc/lang-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasIntersection } from '@skmtc/core/OasIntersection'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toTsValue } from './Ts.ts'
import { applyModifiers } from './applyModifiers.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TsIntersectionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasIntersection
  /** The members to render: the router leaves out those that constrain nothing. Defaults to `schema.members`. */
  members?: OasIntersection['members']
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

export class TsIntersection extends TsSnippet {
  type = 'intersection' as const
  members: TypeSystemValue[]
  modifiers: Modifiers

  constructor({ context, generatorKey, destinationPath, members, modifiers, schema }: TsIntersectionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.members = (members ?? schema.members).map(member => {
      return toTsValue({
        destinationPath,
        schema: member,
        required: true,
        context
      })
    })

    this.modifiers = modifiers
  }

  override toString(): string {
    // Each member of two or more is in parentheses: `&` binds tighter than
    // the `|` of a member that is a union, an enum or nullable. A lone
    // member is the whole type, and no member at all allows any value.
    const members =
      this.members.length > 1
        ? this.members.map(member => `(${member})`).join(' & ')
        : `${this.members[0] ?? 'unknown'}`

    return applyModifiers(members, this.modifiers)
  }
}
