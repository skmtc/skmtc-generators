import type { OasSchema } from '@skmtc/core/OasSchema'
import { toModelName } from '@skmtc/core/refFns'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ErlangName } from '@skmtc/lang-erlang/ErlangName'
import { toErlangModelProjectionBase } from '@skmtc/lang-erlang/toErlangModelProjectionBase'
import { toErlangParamsProjectionBase } from '@skmtc/lang-erlang/toErlangParamsProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the `src` folder of the Erlang
// application. Every generated file is in that one folder, as the modules
// of an application are.

/** The type of a model in its module: `pet_model:t()`. */
export const TYPE_NAME = 't'

/** The function of a model's module that reads what `json:decode/1` gave: `pet_model:from_json/1`. */
export const FROM_JSON = 'from_json'

/** The function that reads a type with no model: `get_pets_response_from_json`. */
export const toFromJsonName = (typeName: string): string =>
  `${typeName}_${FROM_JSON}`

/** The variable that holds the JSON value which a function reads. */
export const JSON_VARIABLE = 'Json'

export const ErlangJsonBase = toErlangModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // The name of the module, from the ref only: `OrderStatus` is
  // `order_status_model`. `toModelName` names a component by its
  // `refName`, and any other target by its whole pointer.
  //
  // Erlang has one space of module names for every application and for
  // OTP itself. The suffix keeps a model apart from a module of OTP: a
  // model named `Lists`, `File` or `User` would take the place of
  // `lists`, `file` or `user`.
  toIdentifierName({ ref }): string {
    return `${new ErlangName(toModelName(ref)).toAtom()}_model`
  },

  // A model is a module: its type, and the functions that read and write it.
  toIdentifierType: () => ({ type: 'module' }),

  // One file for each model. The name of the file is the name of the
  // module: `name` is the name that the run gave the model, with its
  // counter when two schemas ask for one module (`pet_model2`).
  toExportPath: ({ name, toWorkspacePath }) => toWorkspacePath(`@/${name}.erl`),
})

/** What says which schema with no name it is. */
export type InlineSchemaParams = {
  /** The name of its type: `get_pets_response`. */
  name: string
  schema: OasSchema
  /** The file of the generator that reads the value. */
  destinationPath: WorkspacePath
}

/** The base of the type of a schema with no name. */
export const InlineTypeBase = toErlangParamsProjectionBase<InlineSchemaParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.name,
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ params }) => params.destinationPath,
})

/**
 * The base of the function that reads a value of that type. It has one
 * argument, and the module does not export it.
 */
export const InlineDecoderBase = toErlangParamsProjectionBase<InlineSchemaParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toFromJsonName(params.name),
  toIdentifierType: () => ({ type: 'function', typeName: '1', exported: false }),
  toExportPath: ({ params }) => params.destinationPath,
})
