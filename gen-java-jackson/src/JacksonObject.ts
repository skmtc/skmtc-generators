import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import { JavaNestedType } from '@skmtc/lang-java/JavaNestedType'
import { GENERATOR_KEY, toNestedName, toSealedUnions } from './base.ts'
import type { JacksonModel } from './Jackson.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonMap } from './JacksonMap.ts'
import { JacksonRecord } from './JacksonRecord.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'

type JacksonObjectArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  inlineName: string
  model: JacksonModel | undefined
}

/**
 * An object.
 *
 * Where a type is written, an object with properties is a record, which
 * a type position can only name: the record is a nested type of the
 * file. An object with no properties is a map: `Map<String, T>`.
 *
 * Where the object is the model of a file, it is the declaration: a
 * record with a component for each property, or a record with the one
 * component `value` for the map.
 */
export class JacksonObject extends JacksonDeclarable {
  type: ObjectRecord | ObjectMap

  constructor(args: JacksonObjectArgs) {
    super({
      context: args.context,
      generatorKey: GENERATOR_KEY,
      stackTrail: args.objectSchema.stackTrail.clone(),
    })

    // `properties` is `null` on a nullable object with a `null` default.
    this.type = isEmpty(args.objectSchema.properties ?? {})
      ? new ObjectMap(args)
      : new ObjectRecord(args)
  }

  override toString(): string {
    return `${this.type}`
  }
}

/** An object with properties: the record of a model, or the name of a nested record. */
class ObjectRecord {
  record: ModelRecord | NestedRecord

  constructor(
    { context, destinationPath, objectSchema, inlineName, model }:
      JacksonObjectArgs,
  ) {
    this.record = model === undefined
      ? new NestedRecord({ context, destinationPath, objectSchema, inlineName })
      : new ModelRecord({ context, destinationPath, objectSchema, model })
  }

  toString(): string {
    return `${this.record}`
  }
}

type ModelRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  model: JacksonModel
}

/**
 * The record of a model. It holds the nested types of its file, and it
 * implements the sealed interface of the union that names the model.
 */
class ModelRecord extends JacksonRecord {
  constructor(
    { context, destinationPath, objectSchema, model }: ModelRecordArgs,
  ) {
    super({
      context,
      destinationPath,
      objectSchema,
      name: model.name,
      // The record of the file adds no name to its inline types: `ShipTo`.
      holder: '',
      nestedTypes: model.nestedTypes,
      membership: toSealedUnions(context).memberships.get(model.schemaName),
    })
  }
}

type NestedRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  inlineName: string
}

/** An inline object with properties: a nested record of the file, and its name. */
class NestedRecord extends JavaNestedType {
  constructor(
    { context, destinationPath, objectSchema, inlineName }: NestedRecordArgs,
  ) {
    const name = toNestedName(context, destinationPath, inlineName)

    super({
      context,
      destinationPath,
      declaration: new JacksonRecord({
        context,
        destinationPath,
        objectSchema,
        name,
        holder: name,
        nestedTypes: [],
        membership: undefined,
      }),
    })
  }
}

/** An object with no properties: a map, or the record of a model that is a map. */
class ObjectMap {
  map: JacksonValueRecord | JacksonMap

  constructor(
    { context, destinationPath, objectSchema, inlineName, model }:
      JacksonObjectArgs,
  ) {
    const map = new JacksonMap({
      context,
      destinationPath,
      objectSchema,
      inlineName,
    })

    this.map = model === undefined ? map : new JacksonValueRecord({
      context,
      destinationPath,
      name: model.name,
      nestedTypes: model.nestedTypes,
      description: objectSchema.description,
      type: map,
    })
  }

  toString(): string {
    return `${this.map}`
  }
}
