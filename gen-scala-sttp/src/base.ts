import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratedPath } from '@skmtc/lang-scala/toGeneratedPath'
import { ScalaName } from '@skmtc/lang-scala/ScalaName'
import { toScalaOasOperationIndexBase } from '@skmtc/lang-scala/toScalaOasOperationIndexBase'
import { toScalaOasOperationProjectionBase } from '@skmtc/lang-scala/toScalaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'

// '@/' is the project's basePath: the folder of the Scala package. Every
// generated file is in that one folder, with the hand-written
// `Client.scala` (`base-files/Client.scala` in this package is a copy to
// start from). The files of one folder are one package, and refer to each
// other with no import.

/** The file of the trait that holds one service for each tag, before the suffix of generated files. */
export const SERVICES_PATH = '@/Services.scala'

/** The file of the trait that holds one service for each tag, as the run writes it. */
export const toServicesPath = (context: GenerateContextType): string =>
  toGeneratedPath(context, SERVICES_PATH)

/** The trait that the hand-written `Client` extends: `client.pets`. */
export const SERVICES_NAME = 'Services'

/** The hand-written class that each service gets, and that makes each request. */
export const CLIENT_NAME = 'Client'

/** The hand-written type of a call that gave no value. */
export const API_ERROR_NAME = 'ApiError'

/** A type of sttp, and the package it is imported from. */
export type SttpType = {
  name: string
  module: string
}

/** The request that a method gives, and that the caller sends. */
export const REQUEST_TYPE: SttpType = { name: 'Request', module: 'sttp.client4' }

/** The HTTP method of a request: `Method.GET`. */
export const METHOD_TYPE: SttpType = { name: 'Method', module: 'sttp.model' }

/** The name of the client in a service: the parameter of its constructor. */
export const CLIENT = 'client'

/** The name of the parameter that takes the request body. */
export const BODY = 'body'

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags?.[0] ?? 'default'

/** The member of `Services` that holds a service: `client.pets`. */
export const toAccessorName = (operation: OasOperation): string =>
  new ScalaName(toTag(operation)).toTerm()

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new ScalaName(toTag(operation)).toType()}Service`

/** The file of a service, which holds its class and its methods. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${toServiceName(operation)}.scala`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `getApiPetsPetId`.
 */
export const toMethodName = (operation: OasOperation, variant: string): string =>
  new ScalaName(withVariant(toEndpointName(operation), variant)).toTerm()

/** The Scala name of a parameter of a method: `X-Request-Id` is `xRequestId`. */
export const toParameterName = (name: string): string => new ScalaName(name).toTerm()

/**
 * The enum of a request body that is an inline enum of one value, from
 * the name of its method: `CreateApiPetsBody`. It is declared in the file
 * of the service. The parser makes each other inline body a component.
 */
export const toBodyTypeName = (methodName: string): string =>
  `${new ScalaName(methodName).toType()}Body`

/** The enum of a response that is an inline enum of one value, from the name of its method: `GetApiPetsResponse`. */
export const toResponseTypeName = (methodName: string): string =>
  `${new ScalaName(methodName).toType()}Response`

/**
 * The enum of a parameter that is an inline enum of one value, from the
 * name of its method and its own name: `GetApiPetsMode`.
 */
export const toParameterTypeName = (methodName: string, name: string): string =>
  `${new ScalaName(methodName).toType()}${new ScalaName(name).toType()}`

/** The base of the class of a service: one file for each tag, with the name of the service. */
export const ServiceBase = toScalaOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The base of the method of an operation: a member of the service that
 * it is given. The file of the method gives the class of the service,
 * which extends {@link ServiceBase}: this file cannot import that class
 * as a value.
 */
export const toServiceMethodBase = (index: typeof Service) =>
  toScalaOasOperationProjectionBase<EnrichmentSchema>({
    id: denoJson.name,
    toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
    toIdentifierType: () => ({ type: 'def' }),
    toIndex: () => index,
  })
