import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, type Nothing, nothing, Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { TypeSystemRecord, TypeSystemValue } from '@skmtc/core/TypeSystem'
import { BloodMap } from '@skmtc/lang-blood/BloodGeneric'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { toBloodJsonType } from './BloodJson.ts'
import { BloodJsonOption } from './BloodJsonOption.ts'
import { BloodJsonUnknown } from './BloodJsonScalars.ts'

type BloodJsonObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An object where a type is written: a map of its `additionalProperties`,
 * `Map<str, i64>`. With none, the values are any JSON.
 *
 * An object with properties is a struct, which Blood can only name there.
 */
export class BloodJsonObject extends BloodSnippet {
  type = 'object' as const
  // The two fields of the TypeSystemObject contract that peers read.
  objectProperties: Nothing = nothing
  recordProperties: Present<TypeSystemRecord>
  modifiers: Modifiers
  annotation: BloodJsonOption

  constructor({ context, generatorKey, destinationPath, modifiers, schema }: BloodJsonObjectArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    if (!isEmpty(schema.properties)) {
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is an object with properties where a type is written, which gen-blood-json cannot render: Blood can only name a struct there. The parser makes each object of the document a component, so such a position has a $ref.`,
      )
    }

    this.modifiers = modifiers

    const declared: Maybe<TypeSystemValue> = schema.additionalProperties.map((schema) =>
      toBloodJsonType({ context, destinationPath, schema, required: true })
    )

    const value = declared.valueOrElse(() =>
      new BloodJsonUnknown({ context, generatorKey, modifiers: { required: true, nullable: false } })
    )

    this.recordProperties = new Present({ value })
    this.annotation = new BloodJsonOption(new BloodMap(value), modifiers)
  }

  override toString(): string {
    return `${this.annotation}`
  }
}
