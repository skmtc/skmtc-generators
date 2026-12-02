import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import {
  createType,
  defineAndRegister,
  GoBlock,
  GoField,
  GoFunctionValue,
  GoParameter,
  GoSnippet,
  GoStruct,
} from '@skmtc/lang-go'
import {
  SERVICE_BASE,
  SERVICES_NAME,
  SERVICES_PATH,
  toAccessorName,
  toServiceName,
} from './base.ts'

/**
 * The services of the client: a struct with one field for each tag, and
 * the function that fills it. The hand-written `Client` embeds the
 * struct, so a caller writes `client.Pets`.
 *
 * ```go
 * // Services has one service for each tag of the API. A Client embeds it.
 * type Services struct {
 * 	Pets *PetsService
 * }
 *
 * func newServices(common *service) Services {
 * 	return Services{
 * 		Pets: (*PetsService)(common),
 * 	}
 * }
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the service.
 */
export class Services extends GoSnippet {
  description = `${SERVICES_NAME} has one service for each tag of the API. A Client embeds it.`
  /** The type of each service, by its field. */
  services: Map<string, string> = new Map()
  fields: GoField[] = []
  entries: ServiceEntry[] = []
  struct: GoStruct
  constructorValue: GoFunctionValue

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // Both read their array when they render: the services arrive later.
    this.struct = new GoStruct(this.fields)

    this.constructorValue = new GoFunctionValue({
      parameters: [new GoParameter({ name: 'common', type: `*${SERVICE_BASE}` })],
      results: [SERVICES_NAME],
      statements: [new ServicesLiteral(this.entries)],
    })
  }

  /**
   * Adds the service of the operation's tag, unless the struct has it.
   * Two tags can give one field (`Services` and `services API` both give
   * `ServicesAPI`), and the struct can hold one of them only, so that
   * stops the run.
   */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the field '${name}' of the ` +
          `client. Give one of the two tags another name: in the document, or with an overlay ` +
          `when the document is not yours.`,
      )
    }

    if (existing === undefined) {
      this.services.set(name, serviceName)
      this.fields.push(new GoField({ name, type: `*${serviceName}` }))
      this.entries.push(new ServiceEntry({ name, serviceName }))
    }
  }

  override toString(): string {
    return `${this.struct}

func newServices${this.constructorValue}`
  }
}

/** The statement of `newServices`: `return Services{ … }`. */
class ServicesLiteral {
  entries: GoBlock

  constructor(entries: ServiceEntry[]) {
    this.entries = new GoBlock(entries, { separator: '\n' })
  }

  toString(): string {
    return `return ${SERVICES_NAME}${this.entries}`
  }
}

type ServiceEntryArgs = {
  name: string
  serviceName: string
}

/**
 * One service of the struct: `Pets: (*PetsService)(common),`. Each
 * service is the one `service` of the client under the type of the tag,
 * so the client makes no value for each of them.
 */
class ServiceEntry {
  name: string
  serviceName: string

  constructor({ name, serviceName }: ServiceEntryArgs) {
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `${this.name}: (*${this.serviceName})(common),`
  }
}

/** The services of this run: found, or made on the first call. */
export const toServices = (context: GenerateContextType): Services => {
  const existing = context.findDefinition({ name: SERVICES_NAME, exportPath: SERVICES_PATH })

  if (existing?.value instanceof Services) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createType(SERVICES_NAME),
    value: new Services({ context }),
    destinationPath: SERVICES_PATH,
  }).value
}
