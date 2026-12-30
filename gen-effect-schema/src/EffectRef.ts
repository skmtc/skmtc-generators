import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { TsSnippet } from '@skmtc/lang-typescript'
import { TsProjection } from '@skmtc/gen-typescript'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { applyModifiers } from './modifiers.ts'
import { EffectProjection } from './EffectProjection.ts'
import denoJson from '../deno.json' with { type: 'json' }
import { LIB, LIB_MODULE } from './lib.ts'
import { needsCoercion } from './coercion.ts'
import { toOptions } from './options.ts'
import { toTypeAlias } from './base.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type EffectRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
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
  /** The lazy form: only for a reference inside a cycle. */
  suspend: Maybe<EffectSuspend>

  constructor(
    {
      context,
      ref,
      destinationPath,
      modifiers,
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
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const coerced = coerce && needsCoercion(ref)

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
      const tsType = context.insert({ projection: TsProjection, ref, variant: 'main' })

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

      this.suspend = new EffectSuspend({ context, name: this.name, typeName: alias })
    } else {
      this.suspend = nothing
    }
  }

  override toString(): string {
    return applyModifiers(this.suspend.valueOr(this.name), this.modifiers)
  }
}

type EffectSuspendArgs = {
  context: GenerateContextType
  name: string
  typeName: string
}

/**
 * A reference that is read when the schema decodes, and not when its module
 * loads: `Schema.suspend((): Schema.Codec<Node$Type> => Node)`.
 */
class EffectSuspend extends SnippetBase {
  name: string
  /**
   * gen-typescript's type, under an alias. It annotates the callback so the
   * enclosing `export const` escapes circular inference.
   */
  typeName: string

  constructor({ context, name, typeName }: EffectSuspendArgs) {
    super({ context })

    this.name = name
    this.typeName = typeName
  }

  override toString(): string {
    return `${LIB}.suspend((): ${LIB}.Codec<${this.typeName}> => ${this.name})`
  }
}
