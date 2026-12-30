import { camelCase, capitalize, decapitalize } from '@skmtc/core/strings'
import { sanitizeIdentifier, toTsModelProjectionBase, toTsParamsProjectionBase } from '@skmtc/lang-typescript'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import {
  assertNotReserved,
  coerceSuffix,
  type EffectSchemaOptions,
} from './options.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The folder every schema and its barrel are written to, in a folder of its
 * own: gen-typescript writes `@/types/user.generated.ts`, and the schema
 * `User` decapitalizes to the same file name. A clone that writes elsewhere
 * changes this one constant.
 */
export const SCHEMA_ROOT = '@/schema-effect'

/** The barrel every schema re-exports itself into. */
export const BARREL_PATH = `${SCHEMA_ROOT}/index.generated.ts`

export const EffectBase = toTsModelProjectionBase<
  EnrichmentSchema,
  EffectSchemaOptions
>({
  id: denoJson.name,

  // Effect's convention: the schema value carries the same PascalCase
  // name as the type it decodes to (`Schema.Class<User>("User")`), so
  // `Change` here is the schema and gen-typescript's `Change` the type.
  // They live in different files; nothing imports both under one name.
  // The coerced reading is a definition of its own, so its name says so:
  // definitions are cached by name and export path. Which is also why no
  // component may carry the suffix itself.
  // The model's `name` enrichment, or a name from `refName`. `ref.refPath` is
  // passed too and is not read by default.
  toIdentifierName({ ref, enrichments, options }): string {
    const setName = enrichments.subject.map(({ name }) => name)
    const name = setName.valueOrElse(() => sanitizeIdentifier(capitalize(camelCase(ref.refName))))

    assertNotReserved(name, setName.valueOr(ref.refName))

    return `${name}${coerceSuffix(options)}`
  },

  toIdentifierType: () => ({ type: 'variable' }),

  // One file per model under SCHEMA_ROOT. `this` is this base's config, so
  // the file follows the base's own name. A projection that overrides
  // toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ ref, enrichments, variant, options, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({
      ref,
      enrichments,
      variant,
      options,
    })

    return toWorkspacePath(`${SCHEMA_ROOT}/${decapitalize(name)}.generated.ts`)
  },
})

/**
 * The name a recursive model's gen-typescript type is imported under, into
 * the file that suspends it. The type shares the schema's name (above), and
 * unaliased it merges with the `export const` (TS2395) or duplicates the
 * value import (TS2300). `$` is what `camelCase` drops from every component
 * name, so no component — `NodeType` beside `Node`, say — can be called this.
 */
export const toTypeAlias = (schemaName: string): string => `${schemaName}$Type`

/**
 * The base of the barrel. It is never inserted: a schema reads its path. It has
 * no subject, so the run knows it by one name, and not by the name of each
 * schema.
 */
export const EffectBarrelBase = toTsParamsProjectionBase({
  id: denoJson.name,
  toIdentifierName: () => 'index',
  toIdentifierType: () => ({ type: 'variable' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(BARREL_PATH, { suffix: false }),
})
