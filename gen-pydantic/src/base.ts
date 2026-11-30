import { camelCase, isEmpty, toModelName } from '@skmtc/core'
import type { StackTrail } from '@skmtc/core'
import {
  sanitizeIdentifier,
  snakeCase,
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
 * Two keys can give one name (`+1` and `-1`). `PydanticModel` makes the
 * names of one class unique.
 */
export const toFieldName = (key: string): string => {
  const name = sanitizeIdentifier(snakeCase(key)).replace(/^_+/, 'field_')

  return reservedFieldNames.has(name) || name.startsWith('model_')
    ? `${name}_`
    : name
}

/** The names that a model module imports from a library. */
const libraryNames: ReadonlySet<string> = new Set([
  'BaseModel',
  'Field',
  'Literal',
  'UUID',
])

const toPascalCase = (name: string): string =>
  camelCase(name, { upperFirst: true })

/**
 * What a keyword of the document adds to the name of an inline object.
 * A keyword that only says where a schema sits adds nothing.
 */
const keywordNames: ReadonlyMap<string, string> = new Map([
  ['components', ''],
  ['schemas', ''],
  ['properties', ''],
  ['paths', ''],
  ['content', ''],
  ['schema', ''],
  ['application/json', ''],
  ['requestBody', 'Body'],
  ['responses', 'Response'],
  ['items', 'Item'],
  ['additionalProperties', 'Value'],
])

/** The keywords whose next frame is a key of the document, not a keyword. */
const keyedKeywords: ReadonlySet<string> = new Set([
  'properties',
  'schemas',
  'paths',
])

type InlineName = { parts: string[]; isKey: boolean }

/**
 * The class name of an inline object, from where it is in the document:
 * `#/components/schemas/Order/properties/shipTo` is `OrderShipTo`, and the
 * request body of `POST /pets` is `PetsPostBody`.
 *
 * A frame is read by its position: the frame after `properties` is a key,
 * so a property named `content` or `schema` keeps its name.
 */
export const toInlineModelName = (stackTrail: StackTrail): string =>
  sanitizeIdentifier(
    stackTrail
      .toSchemaPointer()
      .split('/')
      .map((frame) => frame.replaceAll('~1', '/').replaceAll('~0', '~'))
      .reduce<InlineName>(
        ({ parts, isKey }, frame) => ({
          parts: [
            ...parts,
            isKey
              ? toPascalCase(frame)
              : keywordNames.get(frame) ?? toPascalCase(frame),
          ],
          isKey: !isKey && keyedKeywords.has(frame),
        }),
        { parts: [], isKey: false },
      )
      .parts.join(''),
  )

export const PydanticBase = toPyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The class or alias name, from the ref only: `PascalCase` (PEP 8).
  // `toModelName` names a component by its `refName`, and any other
  // target by its whole pointer.
  // A model named as a library import (`Field`) gets a trailing underscore,
  // or its import would replace the library's name in each module that
  // refers to it.
  toIdentifierName({ ref }): string {
    const name = sanitizeIdentifier(toModelName(ref, toPascalCase))

    return libraryNames.has(name) ? `${name}_` : name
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
