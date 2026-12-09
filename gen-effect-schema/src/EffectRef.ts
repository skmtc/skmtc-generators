import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { TsSnippet } from '@skmtc/lang-typescript'
import { TsProjection } from '@skmtc/gen-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { RefParts } from '@skmtc/core/refFns'
import { applyModifiers } from './modifiers.ts'
import { EffectProjection } from './EffectProjection.ts'
import denoJson from '../deno.json' with { type: 'json' }
import { LIB, LIB_MODULE } from './lib.ts'
import { needsCoercion } from './coercion.ts'
import { toOptions } from './options.ts'
import { toTypeAlias } from './base.ts'

type EffectRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: RefParts
  /** The ref node — attribution, and whether the target needs a twin. */
  schema: OasRef<'schema'>
  /** Query-string mode, as the enclosing parameter object passes it down. */
  coerce?: boolean
}

/**
 * A $ref. Only the peer's NAME lands in this value tree — the Driver
 * (or the recursion branch) resolves the definition and stitches the
 * cross-file import. Never inline-expand a ref and never hand-write
 * its import.
 *
 * Under `coerce` (a path or query parameter) a target with a number,
 * boolean or array in it is asked for as its `FromString` twin,
 * `{ options: { coerce: true } }` — `limit?: PageSize` would refuse every
 * `?limit=50`. A target of strings reads the same either way, so the ref
 * lands on the JSON reading; `needsCoercion` answers the same for every
 * reader, which keeps one spelling per definition.
 */
export class EffectRef extends TsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  /**
   * Set only on a reference inside a cycle: gen-typescript's type, under
   * an alias, annotating the `Schema.suspend` callback so the enclosing
   * `export const` escapes circular inference.
   */
  typeName: string | null

  constructor(
    {
      context,
      ref,
      destinationPath,
      modifiers,
      schema,
      coerce = false,
    }: EffectRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: 'main',
      }),
      stackTrail: schema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const coerced = coerce && needsCoercion(schema)

    // A reference back to a model whose projection is being constructed
    // comes back `suspended`; any other reference inside a cycle comes back
    // `inCycle`. Both render `Schema.suspend`: a plain reference is read when
    // the module loads, and any model of a cycle can be the first one loaded.
    // `toModelRef` constructs or reuses every other model, and stitches the
    // model's import in every case. The options are part of the identity: a
    // coerced reference names the FromString twin.
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: EffectProjection,
      variant: 'main',
      options: toOptions(coerced),
    })

    this.name = modelRef.settings.identifier.name

    if (modelRef.suspended || modelRef.inCycle) {
      // A twin's arrays are readonly (`mutable` refuses `ArrayEnsure`), so
      // no annotation on its suspend holds against the model's type.
      if (coerced) {
        throw new Error(
          `${ref.refName} is recursive and referenced from a path or query parameter, which its FromString twin cannot express — give the parameter a schema that does not refer back to itself`,
        )
      }

      // Rendered below as `Schema.suspend`. Never coerced — that case threw
      // above — so it is the JSON reading it names.
      const settings = modelRef.settings

      // Identity only, before anything is inserted: a clone that points both
      // generators at one folder would put the type in the schema's own
      // file, and the engine's report of that names neither.
      const tsSettings = context.toModelContentSettings({
        ref,
        projection: TsProjection,
        variant: 'main',
      })

      // Both are workspace paths: one spelling on every host.
      if (tsSettings.exportPath === settings.exportPath) {
        throw new Error(
          `${ref.refName} is recursive, and gen-typescript would write its type into ${settings.exportPath}, the file gen-effect-schema writes its schema to — give the two generators' toExportPath different folders`,
        )
      }

      // Inserted with no destination so the engine stitches no import: the
      // type is imported under its alias (base.ts).
      const tsType = context.insertModel(TsProjection, ref, {
        variant: 'main',
      })

      const alias = toTypeAlias(settings.identifier.name)

      this.register({
        imports: {
          [LIB_MODULE]: [LIB],
          [tsSettings.exportPath]: [
            { name: tsType.toName(), alias, type: 'type' },
          ],
        },
        destinationPath,
      })

      this.typeName = alias
    } else {
      this.typeName = null
    }
  }

  override toString(): string {
    const content = this.typeName === null
      ? this.name
      : `${LIB}.suspend((): ${LIB}.Codec<${this.typeName}> => ${this.name})`

    return applyModifiers(content, this.modifiers)
  }
}
