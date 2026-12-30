import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import { GENERATOR_KEY, toSealedUnions } from './base.ts'
import type { JacksonModel } from './Jackson.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonMap } from './JacksonMap.ts'
import { JacksonRecord } from './JacksonRecord.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  model: JacksonModel
}

/**
 * An object: the model of a file. The parser makes each object of the
 * document a component, so an object is always a declaration: a record
 * with a component for each property, or a record with the one component
 * `value` for a map.
 */
export class JacksonObject extends JacksonDeclarable {
  record: ModelRecord | JacksonValueRecord

  constructor(
    { context, destinationPath, objectSchema, model }: JacksonObjectArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.record = isEmpty(objectSchema.properties)
      ? new JacksonValueRecord({
        context,
        destinationPath,
        name: model.name,
        description: objectSchema.description,
        type: new JacksonMap({ context, destinationPath, objectSchema }),
      })
      : new ModelRecord({ context, destinationPath, objectSchema, model })
  }

  override toString(): string {
    return `${this.record}`
  }
}

/**
 * The record of a model. It implements the sealed interface of the union
 * that names the model.
 */
class ModelRecord extends JacksonRecord {
  constructor(
    { context, destinationPath, objectSchema, model }: JacksonObjectArgs,
  ) {
    super({
      context,
      destinationPath,
      objectSchema,
      name: model.name,
      membership: Maybe.fromUndefined(
        toSealedUnions(context).memberships.get(model.schemaName),
      ),
    })
  }
}
