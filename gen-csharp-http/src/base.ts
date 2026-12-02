import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { CsName } from '@skmtc/lang-csharp/CsName'

// '@/' is the project's basePath: the folder of the C# project. Every
// generated file is in that one folder, with the hand-written files of
// the client (`base-files/` in this package has copies to start from).
// The files of one folder are one namespace, and read each other with no
// `using`.

/** The hand-written class of the client, which is partial: a generated file adds the services. */
export const CLIENT_NAME = 'ApiClient'

/** The file of the generated part of the client: one property for each service. */
export const CLIENT_SERVICES_PATH = '@/ApiClientServices.cs'

/** The hand-written class of a request, which each method makes. */
export const REQUEST_NAME = 'ApiRequest'

/** The parameter of the constructor of a service, which each method reads. */
export const CLIENT_PARAMETER = 'client'

/** The parameter of the request body. */
export const BODY_PARAMETER = 'body'

/** The parameter that stops a request, which each method takes last. */
export const CANCELLATION_PARAMETER = 'cancellationToken'

/** The local variable of the request. */
export const REQUEST_VARIABLE = 'request'

/**
 * The names that a parameter of the document cannot have: the names that
 * each method declares or reads.
 */
export const RESERVED_NAMES: readonly string[] = [
  CLIENT_PARAMETER,
  BODY_PARAMETER,
  CANCELLATION_PARAMETER,
  REQUEST_VARIABLE,
]

/**
 * The tag of an operation, and each name that comes from it. The service
 * of an operation is its first tag. The class of a service, its file and
 * its property of the client read the same names from here.
 */
export class OperationTag {
  /** The tag as the document writes it: `pets`. */
  name: string
  /** The property of the client that gives the service: `Pets`. */
  accessorName: string
  /** The class of the service: `PetsService`. */
  serviceName: string
  /** The file of the service, which holds its class and its methods. */
  servicePath: string

  constructor(operation: OasOperation) {
    this.name = operation.tags?.[0] ?? 'default'
    this.accessorName = new CsName(this.name).toPascal()
    this.serviceName = `${this.accessorName}Service`
    this.servicePath = `@/${this.serviceName}.cs`
  }
}

type TagDescriptionArgs = {
  context: GenerateContextType
  tag: OperationTag
}

/**
 * The description that the document gives a tag: the text of the comment
 * above the class of a service, and above its property of the client. A
 * tag with no description renders nothing.
 */
export class TagDescription {
  text: string | undefined

  constructor({ context, tag }: TagDescriptionArgs) {
    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.text = document?.tags
      ?.find(({ name }) => name === tag.name)
      ?.description
  }

  toString(): string {
    return this.text ?? ''
  }
}
