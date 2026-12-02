import { camelCase } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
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
 * What the name of each model ends with: `OrderTypedDict`. A project can
 * have a class of the same schema from another generator (`Order`, a
 * pydantic model), and one module can name both. A name comes from the
 * ref only, so the suffix is the same for each kind: a type alias has it
 * too.
 */
const SUFFIX = 'TypedDict'

/** The kind of the definition of a model: a class, or an assignment. */
export type ModelKind = 'class' | 'variable'

/**
 * Whether Python changes a key that is written in a class body: a name
 * that starts with `__` and does not end with `__` (`__v`) gets the name
 * of the class in front of it.
 */
const isMangled = (key: string): boolean =>
  key.startsWith('__') && !key.endsWith('__')

/**
 * Whether a key of the document can be a key of the class form of a
 * `TypedDict`. A key keeps its name on the wire, and the class form writes
 * a key as a Python name. A key that cannot be one (`first-name`, `class`,
 * `+1`, `__v`) sends its model to the functional form.
 */
const isClassKey = (key: string): boolean =>
  isPyIdentifierName(key) && !pyKeywords.has(key) && !isMangled(key)

/**
 * The form of a model, from its keys: the class form when each key can be
 * written as a Python name, and else the functional form, which is an
 * assignment. This is the one place that chooses the form: the kind of
 * the definition and its value both come from it.
 */
export const toModelKind = (keys: string[]): ModelKind =>
  keys.every(isClassKey) ? 'class' : 'variable'

/** The name of a model with the suffix. */
const toTypedDictName = (name: string): string => `${name}${SUFFIX}`

/** The name of an inline object, from where it is in the document: `OrderShipToTypedDict`. */
export const toInlineModelName = (stackTrail: StackTrail): string =>
  toTypedDictName(toInlineClassName(stackTrail))

export const TypedDictBase = toPyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The name, from the ref only: `PascalCase` (PEP 8), and the suffix.
  toIdentifierName({ ref }): string {
    return toTypedDictName(
      sanitizeIdentifier(
        toModelName(ref, (name) => camelCase(name, { upperFirst: true })),
      ),
    )
  },

  // An object with properties is a `TypedDict`, in the form that
  // `toModelKind` gives. Any other schema is a type alias.
  toIdentifierType(ref, context) {
    const schema = context.resolveSchemaRefOnce(ref)

    if (schema.type !== 'object' || isEmpty(schema.properties ?? {})) {
      return { type: 'type-alias' }
    }

    return { type: toModelKind(Object.keys(schema.properties ?? {})) }
  },

  // One module for each model.
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `${MODELS_ROOT}/${sanitizeIdentifier(snakeCase(name))}.py`
  },
})
