import { toModelName } from '@skmtc/core/refFns'
import { ErlangName } from '@skmtc/lang-erlang/ErlangName'
import { toErlangModelProjectionBase } from '@skmtc/lang-erlang/toErlangModelProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the `src` folder of the Erlang
// application. Every generated file is in that one folder, as the modules
// of an application are.

/**
 * The type of a value that the schema says nothing about: what
 * `json:decode/1` gives for any JSON.
 */
export const JSON_VALUE = 'json:decode_value()'

/**
 * A variable of generated code, at a depth of nesting: `Value`, and
 * `Value1` inside an expression that already has a `Value`.
 *
 * The code that reads a nested object or array binds a variable at each
 * level. Erlang warns about a variable of an inner `fun` or comprehension
 * that has the name of an outer one, so each level has its own names.
 */
export const toVariable = (name: string, depth: number): string =>
  depth === 0 ? name : `${name}${depth}`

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

  // One file for each model. The name of the file is the name of the module.
  toExportPath({ ref, enrichments, variant }): string {
    return `@/${this.toIdentifierName({ ref, enrichments, variant })}.erl`
  },
})
