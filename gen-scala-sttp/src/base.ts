import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ScalaName } from '@skmtc/lang-scala/ScalaName'
import { toScalaIndexBase } from '@skmtc/lang-scala/toScalaIndexBase'
import { toScalaOasOperationProjectionBase } from '@skmtc/lang-scala/toScalaOasOperationProjectionBase'
import invariant from 'tiny-invariant'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

// '@/' is the project's basePath: the folder of the Scala package. Every
// generated file is in that one folder, with the hand-written
// `Client.scala` (`base-files/Client.scala` in this package is a copy to
// start from). The files of one folder are one package, and refer to each
// other with no import.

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
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? 'default'

/** The member of `Services` that holds a service: `client.pets`. */
const toAccessorName = (tag: string): string => new ScalaName(tag).toTerm()

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (tag: string): string => `${new ScalaName(tag).toType()}Service`

/** What says which service it is: the class that its tag gives. Two tags can give one class. */
export type ServiceParams = {
  /** The class of the service: `PetsService`. */
  serviceName: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => ({
  serviceName: toServiceName(toTag(operation)),
})

type ToAccessorNameArgs = {
  context: GenerateContextType
  serviceName: string
}

/**
 * The accessor of a service: the one of the first tag of the document that
 * gives the service. The tags `2` and `x2` both give
 * `X2Service`, and their accessors are `` `2` `` and `x2`.
 */
export const toServiceAccessorName = ({ context, serviceName }: ToAccessorNameArgs): string => {
  const tag = context.document.value.operations
    .map(toTag)
    .find((tag) => toServiceName(tag) === serviceName)

  invariant(tag !== undefined, `No tag of the document gives the service '${serviceName}'`)

  return toAccessorName(tag)
}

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
export const ServiceBase = toScalaIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.serviceName,
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ name, toWorkspacePath }) => toWorkspacePath(`@/${name}.scala`),
})

/** The base of the trait of the services: the Index that holds the service of each tag. */
export const ServicesBase = toScalaIndexBase<Service>({
  id: denoJson.name,
  toIdentifierName: () => SERVICES_NAME,
  toIdentifierType: () => ({ type: 'trait' }),
  toExportPath: ({ name, toWorkspacePath }) => toWorkspacePath(`@/${name}.scala`),
})

/**
 * The base of the method of an operation. It has no file of its own: the
 * entry inserts it into the service of its tag.
 */
export const ServiceMethodBase = toScalaOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'def' }),
})
