import { TsString } from './TsString.ts'
import { TsArray } from './TsArray.ts'
import { List } from '@skmtc/core/List'
import type { OasRef } from '@skmtc/core/OasRef'
import { TsRef } from './TsRef.ts'
import { TsRefSite } from './TsRefSite.ts'
import { TsObject } from './TsObject.ts'
import { TsUnion } from './TsUnion.ts'
import { TsIntersection } from './TsIntersection.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { SchemaToValueFn, SchemaType } from '@skmtc/core/TypeSystem'
import { TsNumber } from './TsNumber.ts'
import { TsInteger } from './TsInteger.ts'
import { TsBoolean } from './TsBoolean.ts'
import { TsVoid } from './TsVoid.ts'
import { TsUnknown } from './TsUnknown.ts'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * Maps a parsed schema node to its TypeScript snippet. Fine-grained
 * attribution is captured via each snippet's super call, which snapshots the
 * schema's `stackTrail` (`stackTrail: schema.stackTrail.clone()`) — no
 * router-level wrapper. The originating node is passed to
 * every snippet, including the ones that read nothing else from it
 * (`number` / `unknown`).
 * `void` takes none — `OasVoid` is not part of the `OasSchema` union.
 */
/** Arguments for {@link SkippedKeywords}. */
type SkippedKeywordsArgs = {
  ref: OasRef<'schema'>
  /** The keywords next to the reference that its target does not take. At least one. */
  keywords: string[]
}

/** The warning for the keywords next to a reference that its target does not take: they are left out. */
class SkippedKeywords {
  ref: OasRef<'schema'>
  keywords: List<string>

  constructor({ ref, keywords }: SkippedKeywordsArgs) {
    this.ref = ref
    this.keywords = new List(keywords, ', ')
  }

  toString(): string {
    return `The keywords ${this.keywords} next to the reference to ${this.ref.$ref} at ${this.ref.stackTrail} do not fit its target and are left out.`
  }
}

export const toTsValue: SchemaToValueFn = ({
  schema: schemaNode,
  destinationPath,
  required,
  context
}) => {
  // `schemaNode` arrives typed as the generic `Schema` parameter, and TypeScript
  // does not narrow a type parameter by discriminant. Widening it to the
  // `SchemaType` union lets the switch below narrow each case on its own.
  const schema: SchemaType = schemaNode

  const modifiers: Modifiers = {
    required,
    nullable: 'nullable' in schema && schema.nullable
  }

  const generatorKey = toGeneratorOnlyKey({ generatorId: denoJson.name })

  switch (schema.type) {
    case 'custom':
      return schema
    case 'ref': {
      // As in the project's gen-zod clone: the keywords next to a reference
      // that its target does not take are left out, and logged here.
      const skipped = schema.toSkippedSiblings()

      if (skipped.length > 0) {
        context.logger.warn(new SkippedKeywords({ ref: schema, keywords: skipped }).toString())
      }

      // As in the project's gen-zod clone: keywords next to a reference that
      // change which values it accepts render with the model's name (see
      // TsRefSite). Both clones must agree, as gen-zod annotates a recursive
      // model `z.ZodType<T>` with this type.
      return schema.hasValueSiblings()
        ? new TsRefSite({ context, generatorKey, destinationPath, ref: schema, modifiers })
        : new TsRef({ context, destinationPath, ref: schema, modifiers })
    }
    case 'array':
      return new TsArray({ context, destinationPath, modifiers, generatorKey, schema })
    case 'object':
      return new TsObject({ context, destinationPath, value: schema, modifiers, generatorKey })
    case 'union':
      return new TsUnion({ context, destinationPath, modifiers, generatorKey, schema })
    case 'intersection':
      return new TsIntersection({
        context,
        destinationPath,
        modifiers,
        generatorKey,
        schema,
        // As in stock gen-typescript: an object with no properties and no
        // schema for other keys says nothing about the value, and rendered it
        // would turn each property of the other member into `never`.
        members: schema.members.filter(
          member =>
            !(
              member.type === 'object' &&
              Object.keys(member.properties).length === 0 &&
              member.additionalProperties.isNothing()
            )
        )
      })
    case 'number':
      return new TsNumber({ context, modifiers, generatorKey, schema })
    case 'integer':
      return new TsInteger({ context, integerSchema: schema, modifiers, generatorKey })
    case 'boolean':
      return new TsBoolean({ context, booleanSchema: schema, modifiers, generatorKey })
    case 'void':
      return new TsVoid({ context, generatorKey })
    case 'string':
      return new TsString({ context, stringSchema: schema, modifiers, generatorKey })
    case 'unknown':
      return new TsUnknown({ context, generatorKey, schema, modifiers })
    default: {
      const unhandled: never = schema

      throw new Error(`no TypeScript type for the schema ${JSON.stringify(unhandled)}`)
    }
  }
}
