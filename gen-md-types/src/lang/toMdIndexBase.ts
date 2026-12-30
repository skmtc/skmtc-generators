import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { IdentifierType } from '@skmtc/core/IdentifierType'
import { type IndexBaseConfig, toIndexBase } from '@skmtc/core/toIndexBase'
import {
  type ParamsProjectionBaseConfig,
  toParamsProjectionBase
} from '@skmtc/core/toParamsProjectionBase'
import { MdSnippet } from './MdSnippet.ts'

/**
 * Builds the base class of a Markdown Index: a contents page, or a group
 * in one. The class that extends it writes its `definitions`.
 */
export const toMdIndexBase = <Member extends GeneratedValue, Params = undefined>(
  config: IndexBaseConfig<Params, IdentifierType>
) => {
  return toIndexBase<Member, Params, IdentifierType>(MdSnippet, config)
}

/** Builds the base class of a Markdown projection with no subject: one definition that its params name. */
export const toMdParamsProjectionBase = <Params = undefined>(
  config: ParamsProjectionBaseConfig<Params, IdentifierType>
) => {
  return toParamsProjectionBase<Params, IdentifierType>(MdSnippet, config)
}
