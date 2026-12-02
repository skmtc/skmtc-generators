import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import { RsName } from '@skmtc/lang-rust/RsName'
import { toRsOasOperationIndexBase } from '@skmtc/lang-rust/toRsOasOperationIndexBase'
import { toRsOasOperationProjectionBase } from '@skmtc/lang-rust/toRsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { ClientMethods } from './ClientMethods.ts'
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the Rust module that holds
// the SDK. It has four parts:
//
// - `client.rs`: the client, the error and the request. It is written by
//   hand (`base-files/client.rs` in this package is a copy to start from).
// - `operations.rs`: one method of the client for each operation.
// - `types/`: the models, which `@skmtc/gen-rust-serde` writes.
// - `mod.rs`: the line for each of the three, which Rust needs to compile
//   them.

/** The `mod.rs` of the SDK: the module that the hand-written client is in. */
export const ROOT_MODULE_PATH = '@/mod.rs'

/** The hand-written file of the client. */
export const CLIENT_PATH = '@/client.rs'

/**
 * The module of the hand-written client. A generated file reads it by this
 * one name and writes `client::Client`, so no model of the document can
 * have the name of something that the file reads from the client.
 */
export const CLIENT_MODULE = 'client'

/** The type that gets a method for each operation. */
export const CLIENT_TYPE = 'client::Client'

/** The result of each method: `client::Result<T>` is `Result<T, client::Error>`. */
export const RESULT_TYPE = 'client::Result'

/** The names that the folder makes public from the hand-written client. */
export const CLIENT_NAMES: string[] = ['Client', 'Error']

/** The file that has the methods. */
export const OPERATIONS_PATH = '@/operations.rs'

/** The name that the engine keeps the block of methods under. Rust code does not read it. */
export const OPERATIONS_NAME = 'ClientMethods'

/** The parameter that holds the request body. */
export const BODY_PARAMETER = 'body'

/** The names that a parameter of the document cannot have. */
export const RESERVED_PARAMETERS: readonly string[] = ['self', BODY_PARAMETER]

/** The Rust name of a parameter of the document: `petId` is `pet_id`. */
export const toParameterName = (name: string): string => new RsName(name).toSnake()

/**
 * The base of the block that holds the methods: one `impl` block of the
 * client, in one file for every operation.
 */
export const ClientMethodsBase = toRsOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: () => OPERATIONS_NAME,
  // The methods of the client, which the hand-written file declares.
  toIdentifierType: () => ({ type: 'impl', typeName: CLIENT_TYPE }),
  // One file for every operation.
  toExportPath: () => OPERATIONS_PATH,
})

/**
 * The base of one method of the client.
 *
 * `ClientMethods.ts` and this file import each other. `toIndex` reads
 * `ClientMethods` only when the engine builds a method, but
 * `ClientMethods` extends `ClientMethodsBase` when its file loads. So
 * `ClientMethods.ts` must load before this file: `src/mod.ts` imports it
 * first.
 */
export const ClientMethodBase = toRsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The name of the method, from the method and the path of the operation
  // (`GET /pets/{petId}` is `get_pets_pet_id`). `operationId` is the
  // document author's, and changes without notice.
  toIdentifierName: ({ operation, variant }) =>
    new RsName(withVariant(toEndpointName(operation), variant)).toSnake(),
  // The caller awaits each method.
  toIdentifierType: () => ({ type: 'asyncFn' }),
  toIndex: () => ClientMethods,
})
