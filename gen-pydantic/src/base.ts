import { camelCase } from '@skmtc/core/strings'
import { isEmpty } from '@skmtc/core/isEmpty'
import { toModelName } from '@skmtc/core/refFns'
import type { StackTrail } from '@skmtc/core/StackTrail'
import {
  PyNameScope,
  sanitizeIdentifier,
  snakeCase,
  toInlineClassName,
  toPyModelProjectionBase,
} from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Python package.

/** The package that holds one module for each model. */
export const MODELS_ROOT = '@/types'

/**
 * The hand-written module that defines the `BaseModel` every generated
 * model extends. It holds the pydantic config, which is the same for
 * every document. `base-files/_models.py` in this package is a copy to
 * start from.
 */
export const BASE_MODEL_PATH = '@/_models.py'

/**
 * The names a field cannot have. A field of the name of a `BaseModel`
 * method replaces the method. A field of the name of a type breaks its
 * class: an annotation is read in the names of the class first, so in
 * `date: date | None = None` the annotation `date` is the default, `None`.
 */
const reservedFieldNames: ReadonlySet<string> = new Set([
  // Methods of pydantic's BaseModel.
  'construct',
  'copy',
  'dict',
  'from_orm',
  'json',
  'parse_file',
  'parse_obj',
  'parse_raw',
  'schema',
  'schema_json',
  'update_forward_refs',
  'validate',
  // Types that a model writes in an annotation.
  'bool',
  'date',
  'datetime',
  'float',
  'int',
  'list',
  'object',
  'str',
])

/**
 * The attribute name of a property: `snake_case`, and a valid Python
 * identifier. pydantic reads a leading underscore as a private attribute,
 * so a name that would start with one starts with `field_`. A reserved
 * name, and each name in `model_…`, which pydantic keeps for itself, gets
 * a trailing underscore.
 *
 * Two keys can give one name (`+1` and `-1`). `FieldNames` makes the
 * names of one class unique.
 */
export const toFieldName = (key: string): string => {
  const name = sanitizeIdentifier(snakeCase(key)).replace(/^_+/, 'field_')

  return reservedFieldNames.has(name) || name.startsWith('model_')
    ? `${name}_`
    : name
}

/**
 * The attribute name of each property of one object.
 *
 * A key that is its own Python name (`id`, `user_id`) keeps it, wherever
 * it is in the document. Each other name avoids every key of the object: pydantic
 * fills a field from its key and from its name, so a name that is the
 * key of another field would take that field's value.
 *
 * `@id` and `id` give `id_2` and `id`, in either order.
 */
export class FieldNames {
  /** Each key with its name, in the order of the document. */
  all: { key: string; name: string }[]

  constructor(keys: string[]) {
    const scope = new PyNameScope(keys)

    this.all = keys.map((key) => {
      const name = toFieldName(key)

      return { key, name: name === key ? key : scope.claim(name) }
    })
  }
}

/**
 * The names that a model module imports from a library, or from the
 * hand-written base module.
 */
const libraryNames: ReadonlySet<string> = new Set([
  'BaseModel',
  'ExactBool',
  'ExactInt',
  'Field',
  'Literal',
  'UUID',
])

const toPascalCase = (name: string): string =>
  camelCase(name, { upperFirst: true })

/** A class named as a library import would take its place in the module. */
const toClassName = (name: string): string =>
  libraryNames.has(name) ? `${name}_` : name

/**
 * The class name of an inline object, from where it is in the document:
 * `OrderShipTo`. `Base.model` gives `BaseModel_`.
 */
export const toInlineModelName = (stackTrail: StackTrail): string =>
  toClassName(toInlineClassName(stackTrail))

export const PydanticBase = toPyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The class or alias name, from the ref only: `PascalCase` (PEP 8).
  // `toModelName` names a component by its `refName`, and any other
  // target by its whole pointer.
  // A model named as a library import (`Field`) gets a trailing underscore,
  // or its import would replace the library's name in each module that
  // refers to it.
  toIdentifierName({ ref }): string {
    return toClassName(sanitizeIdentifier(toModelName(ref, toPascalCase)))
  },

  // An object with properties is declared as a class, and any other
  // schema as a type alias. `PydanticDeclaredObject` renders the value by
  // the same rule.
  toIdentifierType(ref, context) {
    const schema = context.resolveSchemaRefOnce(ref)

    return schema.type === 'object' && !isEmpty(schema.properties ?? {})
      ? { type: 'class' }
      : { type: 'type-alias' }
  },

  // One module for each model. A module name is `snake_case`, and a
  // keyword cannot be one (`class.py`).
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `${MODELS_ROOT}/${sanitizeIdentifier(snakeCase(name))}.py`
  },
})
