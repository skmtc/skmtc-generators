import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { SwiftFileTypes } from '@skmtc/lang-swift/SwiftTypeScope'
import { toTypeName } from './base.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableTypeArgs = {
  context: GenerateContextType
  /** The file of the declaration that writes the type. */
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** Whether the place always has a value. */
  required: boolean
  /** The name of a type that the schema needs. The generator that writes the type makes it. */
  name: string
}

/**
 * The Swift type of a schema that another generator writes in a
 * declaration of its own: a parameter, a body or a result of a method.
 *
 * ```swift
 * public func getApiPets(status: GetApiPetsStatus? = nil) async throws -> [Pet]
 * ```
 *
 * A `$ref` is the name of its model, which this generator declares once
 * in the file of the model. A schema with a Swift type is that type
 * (`Int`, `[Pet]`). The parser makes each inline object, union and enum
 * of two values or more a component, so such a schema is a `$ref`. An
 * enum of one value, and an object that another generator builds, have
 * no type that a place can write. This generator declares one in the
 * file of the declaration, under `name`, and writes that name. The items
 * of an array add `Item` to it, and the values of a dictionary add
 * `Value`.
 */
export class SwiftCodableType extends SwiftSnippet {
  type: TypeSystemValue

  constructor(
    { context, destinationPath, schema, required, name }: SwiftCodableTypeArgs,
  ) {
    super({ context })

    this.type = toSwiftCodableValue({
      schema,
      required,
      destinationPath,
      context,
      scope: new SwiftFileTypes({
        context,
        destinationPath,
        toTypeName,
        parts: [name],
      }),
    })
  }

  override toString(): string {
    return `${this.type}`
  }
}
