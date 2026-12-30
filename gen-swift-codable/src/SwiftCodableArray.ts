import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { SwiftArrayType } from '@skmtc/lang-swift/SwiftArrayType'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import type { SwiftTypeScope } from '@skmtc/lang-swift/SwiftTypeScope'
import { ITEM } from './base.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
  scope: SwiftTypeScope
}

/** An array: `[Pet]`, or `[Pet]?` where it can be absent. */
export class SwiftCodableArray extends SwiftSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, destinationPath, modifiers, schema, scope }:
      SwiftCodableArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toSwiftCodableValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
      scope: scope.toChild(ITEM),
    })

    this.annotation = new SwiftCodableOptional({
      type: new SwiftArrayType(this.items),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
