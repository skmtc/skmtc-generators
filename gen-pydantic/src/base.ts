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
 * The names that pydantic's `BaseModel` has as methods. A field of one of
 * these names would replace the method.
 */
const baseModelMethods: ReadonlySet<string> = new Set([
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
])

/**
 * The attribute name of a property: `snake_case`, and a valid Python
 * identifier. pydantic reads a leading underscore as a private attribute,
 * so a name that would start with one starts with `field_`. A name that
 * pydantic uses itself (a method of `BaseModel`, and all of `model_…`)
 * gets a trailing underscore.
 */
export const toFieldName = (key: string): string => {
  const name = sanitizeIdentifier(snakeCase(key)).replace(/^_+/, 'field_')

  return baseModelMethods.has(name) || name.startsWith('model_')
    ? `${name}_`
    : name
}

/**
 * What each frame of a schema's pointer adds to the name of an inline
 * object. A frame that only says where a schema sits adds nothing.
 */
const frameNames: Record<string, string | undefined> = {
  components: '',
  schemas: '',
  properties: '',
  paths: '',
  content: '',
  schema: '',
  'application/json': '',
  requestBody: 'Body',
  responses: 'Response',
  items: 'Item',
  additionalProperties: 'Value',
}

/**
 * The class name of an inline object, from where it is in the document:
 * `#/components/schemas/Order/properties/shipTo` is `OrderShipTo`, and the
 * request body of `POST /pets` is `PetsPostBody`.
 */
export const toInlineModelName = (stackTrail: StackTrail): string =>
  sanitizeIdentifier(
    stackTrail
      .toSchemaPointer()
      .split('/')
      .map((frame) => frame.replaceAll('~1', '/').replaceAll('~0', '~'))
      .map((frame) =>
        frameNames[frame] ?? camelCase(frame, { upperFirst: true })
      )
      .join(''),
  )

export const PydanticBase = toPyModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The class or alias name, from the ref only: `PascalCase` (PEP 8).
  // `toModelName` names a component by its `refName`, and any other
  // target by its whole pointer.
  toIdentifierName({ ref }): string {
    return sanitizeIdentifier(
      toModelName(ref, (name) => camelCase(name, { upperFirst: true })),
    )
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
