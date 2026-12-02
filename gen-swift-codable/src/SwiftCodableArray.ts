import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { toSwiftCodableType } from './SwiftCodable.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'

type SwiftCodableArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** An array: `[Pet]`, or `[Pet]?` where it can be absent. */
export class SwiftCodableArray extends SwiftSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: SwiftCodableOptional

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }: SwiftCodableArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toSwiftCodableType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })

    this.annotation = new SwiftCodableOptional({
      type: new SwiftCodableElements({ items: this.items }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableElementsArgs = {
  items: TypeSystemValue
}

/** The type of an array, with no question mark: `[Pet]`. */
class SwiftCodableElements {
  items: TypeSystemValue

  constructor({ items }: SwiftCodableElementsArgs) {
    this.items = items
  }

  toString(): string {
    return `[${this.items}]`
  }
}
