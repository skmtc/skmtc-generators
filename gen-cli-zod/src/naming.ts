import { capitalize, decapitalize } from '@skmtc/core/strings'
import { sanitizeIdentifier } from '@skmtc/lang-typescript'

// This clone's names, from the refName only. The gen-zod clone keeps a copy
// of this file: the two write each model into one file, so they must
// agree. Keep them in step.

/** Arguments for {@link ModelNames}. */
type ModelNamesArgs = {
  refName: string
}

/** The names of one model and its file, from its refName. */
export class ModelNames {
  /** The zod schema's name: `user_profile` → `user_profile`, `2fa` → `_2fa`, `class` → `classValue`. */
  schemaName: string
  /**
   * The TypeScript type's name: the schema's name capitalized. When
   * capitalizing changes nothing (`2fa`, `_user`), the type gets `Type`, so the
   * schema and the type, which share one file, never share a name.
   */
  typeName: string
  /**
   * The model's file: `@/types/<refName>.generated.ts`, each character that is
   * not a letter, a digit, `.`, `-` or `_` replaced by `_`, since Windows
   * refuses `<>:"/\|?*` in file names. OpenAPI allows only those characters in
   * a component name, so a valid document keeps its refNames as they are.
   */
  path: string

  constructor({ refName }: ModelNamesArgs) {
    // The refName's words, joined camel style across every run of characters
    // that cannot be in an identifier: `aaa_account-id` → `aaa_accountId`,
    // `Pet<T>` → `PetT`, `Foo Bar` → `FooBar`. Letters and digits of any
    // script, `_` and `$` stay, so `stream_watermarkAtUpload` and
    // `stream_watermark_at_upload` (both in Cloudflare's document) stay
    // apart. Upstream's camelCase drops `_` and gave them one name.
    const joined = refName.replace(/[^\p{L}\p{N}_$]+(.)?/gu, (_separators, next?: string) => next?.toUpperCase() ?? '')
    const typeName = sanitizeIdentifier(capitalize(joined))

    this.schemaName = sanitizeIdentifier(decapitalize(joined))
    this.typeName = typeName === this.schemaName ? `${typeName}Type` : typeName
    this.path = `@/types/${refName.replace(/[^\p{L}\p{N}._-]/gu, '_')}.generated.ts`
  }
}
