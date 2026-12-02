import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { RsName } from '@skmtc/lang-rust/RsName'
import { RsNameScope } from '@skmtc/lang-rust/RsNameScope'
import { RESERVED_PARAMETERS } from './base.ts'

/** A parameter of the document, with what the method needs to know about it. */
export type NamedParameter = {
  parameter: OasParameter
  /** The name of the parameter in the method. */
  name: string
  /** Whether a caller must give a value. */
  required: boolean
}

/**
 * What the document says about the parameters of an operation: those of
 * the path, then those of the query, then the headers. That is the order
 * of the arguments of the method.
 *
 * Each parameter has a Rust name of its own. Two parameters of the
 * document can give one name (`pet-id` in the path and `petId` in the
 * query), and no parameter has the name of the receiver or of the body.
 *
 * A parameter of the path is always required: the path has no form
 * without it. A parameter of the query or a header is required when the
 * document says so.
 */
export class OperationParameters {
  all: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new RsNameScope(RESERVED_PARAMETERS)

    this.all = [
      ...operation.toParams(['path']).map((parameter) => ({ parameter, required: true })),
      ...[...operation.toParams(['query']), ...operation.toParams(['header'])].map(
        (parameter) => ({ parameter, required: parameter.required === true }),
      ),
    ].map(({ parameter, required }) => ({
      parameter,
      required,
      name: names.claim(new RsName(parameter.name).toSnake()),
    }))
  }
}
