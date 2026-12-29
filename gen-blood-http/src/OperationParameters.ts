import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { BloodNameScope } from '@skmtc/lang-blood/BloodNameScope'
import { RESERVED_PARAMETERS, toParameterName } from './base.ts'

/** A parameter of the document, with what the function needs to know about it. */
export type NamedParameter = {
  parameter: OasParameter
  /** The name of the parameter in the function. */
  name: string
  /** Whether a caller must give a value. */
  required: boolean
}

/** The headers that OpenAPI describes in other parts of the document. */
const IGNORED_HEADERS: ReadonlySet<string> = new Set(['accept', 'content-type', 'authorization'])

/**
 * What the document says about the parameters of an operation, by place.
 *
 * Each parameter has a Blood name of its own. Two parameters of the
 * document can give one name (`cake-id` in the path and `cakeId` in the
 * query), and no parameter has the name of the body.
 *
 * OpenAPI says to ignore a header parameter named `Accept`, `Content-Type`
 * or `Authorization`.
 */
export class OperationParameters {
  path: NamedParameter[]
  query: NamedParameter[]
  header: NamedParameter[]
  cookie: NamedParameter[]

  constructor(operation: OasOperation) {
    const names = new BloodNameScope(RESERVED_PARAMETERS)

    const toNamed = (parameter: OasParameter): NamedParameter => ({
      parameter,
      name: names.claim(toParameterName(parameter.name)),
      required: parameter.required === true,
    })

    this.path = operation.toParams(['path']).map(toNamed)
    this.query = operation.toParams(['query']).map(toNamed)
    this.header = operation.toParams(['header'])
      .filter(({ name }) => !IGNORED_HEADERS.has(name.toLowerCase()))
      .map(toNamed)
    this.cookie = operation.toParams(['cookie']).map(toNamed)
  }

  /** Every parameter, in the order of the arguments of the function. */
  get all(): NamedParameter[] {
    return [...this.path, ...this.query, ...this.header, ...this.cookie]
  }
}
