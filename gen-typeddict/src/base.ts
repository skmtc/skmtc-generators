import { camelCase, isEmpty, toModelName } from '@skmtc/core'
import type { StackTrail } from '@skmtc/core'
import {
  isPyIdentifierName,
  pyKeywords,
  sanitizeIdentifier,
  snakeCase,
  toInlineClassName,
  toPyModelProjectionBase,
} from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Python package.

/** The package that holds one module for each model. */
export const MODELS_ROOT = '@/typed_dicts'

/**
 * What the name of each model ends with: `OrderDict`. A project can have
 * a class of the same schema from another generator (`Order`, a pydantic
 * model), and one module can name both.
 */
const SUFFIX = 'Dict'

/** The one name that a model imports from `typing` and that ends with the suffix. */
const LIBRARY_NAME = 'TypedDict'

/**
 * The types that a model writes in an annotation. In the class form, a
 * key of one of these names breaks the class: an annotation is read in
 * the names of the class first, so in `list: list[str]` the annotation
 * `list` is the key.
 */
const typeNames: ReadonlySet<string> = new Set([
  'bool',
  'dict',
  'float',
  'int',
  'list',
  'object',
  'str',
])

/**
 * Whether a key of the document can be a key of the class form of a
 * `TypedDict`. A key keeps its name on the wire, and the class form writes
 * a key as a Python name. A key that cannot be one (`first-name`, `class`,
 * `+1`) sends its model to the functional form.
 */
export const isClassKey = (key: string): boolean =>
  isPyIdentifierName(key) && !pyKeywords.has(key) && !typeNames.has(key)

/**
 * The name of a model with the suffix. A schema named `Typed` would take
 * the name of the class that each module imports from `typing`.
 */
const toDictName = (name: string): string => {
  const suffixed = `${name}${SUFFIX}`

  return suffixed === LIBRARY_NAME ? `${suffixed}_` : suffixed
}

/** The name of an inline object, from where it is in the document: `OrderShipToDict`. */
export const toInlineModelName = (stackTrail: StackTrail): string =>
  toDictName(toInlineClassName(stackTrail))

export const TypedDictBase = toPyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The name, from the ref only: `PascalCase` (PEP 8), and the suffix.
  toIdentifierName({ ref }): string {
    return toDictName(
      sanitizeIdentifier(
        toModelName(ref, (name) => camelCase(name, { upperFirst: true })),
      ),
    )
  },

  // An object with properties is a `TypedDict`: a class when each key can
  // be a Python name, and else the functional form, which is an
  // assignment. Any other schema is a type alias. `TypedDictModel` chooses
  // the value by the same rule.
  toIdentifierType(ref, context) {
    const schema = context.resolveSchemaRefOnce(ref)

    if (schema.type !== 'object' || isEmpty(schema.properties ?? {})) {
      return { type: 'type-alias' }
    }

    return Object.keys(schema.properties ?? {}).every(isClassKey)
      ? { type: 'class' }
      : { type: 'variable' }
  },

  // One module for each model.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `${MODELS_ROOT}/${sanitizeIdentifier(snakeCase(name))}.py`
  },
})
