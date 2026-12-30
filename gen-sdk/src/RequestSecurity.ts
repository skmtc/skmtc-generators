import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { List } from '@skmtc/core/List'
import { handlePropertyName, TsSnippet } from '@skmtc/lang-typescript'
import { API_NAME } from './base.ts'
import { ApiDocument, SdkApi } from './SdkApi.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Arguments for {@link RequestSecurity}. */
type RequestSecurityArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  operation: OasOperation
}

/**
 * `security: [[api.auth.bearerAuth]],`: the `security` setting, else the
 * operation's security requirements, else the document's. Each is one
 * alternative: the schemes sent together. An empty alternative, and `[]` as
 * a whole, send no credentials. A scheme is read from `api`, so one that the
 * API does not have is a type error.
 */
export class RequestSecurity extends TsSnippet {
  alternatives: List<SecurityAlternative>

  constructor({ context, destinationPath, operation }: RequestSecurityArgs) {
    super({ context })

    const document = new ApiDocument({ context })

    const alternatives = document.securitySetting.valueOrElse(() =>
      operation.toEffectiveSecurity().map(({ requirement }) => Object.keys(requirement))
    )

    // An alternative with a scheme that `api` does not have cannot be met, so it is left out.
    const met = alternatives.filter((names) => names.every((name) => document.auth[name] !== undefined))

    this.alternatives = new List(met.map((names) => new SecurityAlternative({ context, names })))

    // `api` is one definition for the document, and every request inserts it,
    // so its file is there for an API with no scheme too. Only a request
    // that names a scheme imports it: the insert with a file writes the import.
    const api = { projection: SdkApi }

    context.insert(met.flat().length === 0 ? api : { ...api, destinationPath })
  }

  override toString(): string {
    return `security: [${this.alternatives}],`
  }
}

/** Arguments for {@link SecurityAlternative}. */
type SecurityAlternativeArgs = {
  context: GenerateContextType
  /** The names of the schemes, under `components.securitySchemes`. */
  names: string[]
}

/** `[api.auth.bearerAuth, api.auth.apiKey]`: the schemes that one alternative sends together. */
class SecurityAlternative extends TsSnippet {
  schemes: List<string>

  constructor({ context, names }: SecurityAlternativeArgs) {
    super({ context })

    this.schemes = new List(names.map((name) => handlePropertyName(name, `${API_NAME}.auth`)))
  }

  override toString(): string {
    return `[${this.schemes}]`
  }
}
