import { camelCase, isEmpty, toModelName } from '@skmtc/core'
import type { OasObject, OasRef, OasSchema, StackTrail } from '@skmtc/core'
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
 * Whether a schema is declared as a class: an object with properties.
 * Any other schema is declared as a type alias. The base decides the
 * identifier kind with it, before anything is built, and the projection
 * chooses the value with it, so the two cannot differ.
 */
export const isModelSchema = (
  schema: OasSchema | OasRef<'schema'>,
): schema is OasObject =>
  // The kind of a declaration is decided before the router runs, so this
  // one test of the schema type is outside it.
  // deno-lint-ignore skmtc/single-dispatch
  schema.type === 'object' && !isEmpty(schema.properties ?? {})

/**
 * The attribute name of a property: `snake_case`, and a valid Python
 * identifier. pydantic reads a leading underscore as a private attribute,
 * so a name that would start with one starts with `field_`.
 */
export const toFieldName = (key: string): string =>
  sanitizeIdentifier(snakeCase(key)).replace(/^_+/, 'field_')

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

  toIdentifierType: (ref, context) => ({
    type: isModelSchema(context.resolveSchemaRefOnce(ref))
      ? 'class'
      : 'type-alias',
  }),

  // One module for each model. A module name is `snake_case`, and a
  // keyword cannot be one (`class.py`).
  toExportPath({ ref, enrichments, variant }): string {
    const name = this.toIdentifierName({ ref, enrichments, variant })

    return `${MODELS_ROOT}/${sanitizeIdentifier(snakeCase(name))}.py`
  },
})
