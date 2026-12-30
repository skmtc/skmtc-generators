import type { DefinitionBase } from '@skmtc/core/Definition'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import {
  GoBlock,
  GoField,
  GoFunctionValue,
  GoParameter,
  GoStruct,
  toGoIndexBase,
} from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import { SERVICE_BASE, SERVICES_NAME, SERVICES_PATH } from './base.ts'
import type { Service } from './Service.ts'

// The Index of the services. There is one for the run, so it has no params.
const ServicesBase = toGoIndexBase<Service>({
  id: denoJson.name,
  toIdentifierName: () => SERVICES_NAME,
  toIdentifierType: () => ({ type: 'type' }),
  // The name of the file is fixed, as it was: it does not get the suffix of
  // generated files.
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(SERVICES_PATH, { suffix: false }),
})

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
 * It is an Index: the entry inserts the service of each tag into it.
 */
export class Services extends ServicesBase {
  description: Maybe<string> = new Present(
    `${SERVICES_NAME} has one service for each tag of the API. A Client embeds it.`,
  )
  /** The type of each service, by its field. */
  services: Map<string, string> = new Map()
  fields: GoField[] = []
  entries: ServiceEntry[] = []
  struct: GoStruct
  constructorValue: GoFunctionValue

  constructor(args: IndexConstructorArgs) {
    super(args)

    // Both read their array when they render: the services arrive later.
    this.struct = new GoStruct(this.fields)

    this.constructorValue = new GoFunctionValue({
      parameters: [new GoParameter({ name: 'common', type: `*${SERVICE_BASE}` })],
      results: [SERVICES_NAME],
      statements: [new ServicesLiteral(this.entries)],
    })
  }

  /**
   * Adds a service, unless the struct has it. Two tags can give one field
   * (`Services` and `services API` both give `ServicesAPI`), and the
   * struct can hold one of them only, so that stops the run.
   */
  override addDefinition(definition: DefinitionBase<Service>): void {
    const name = definition.value.accessor
    const serviceName = definition.identifier.name
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the field '${name}' of the ` +
          `client. Give one of the two tags another name: in the document, or with an overlay ` +
          `when the document is not yours.`,
      )
    }

    super.addDefinition(definition)

    if (existing === undefined) {
      this.services.set(name, serviceName)
      this.fields.push(new GoField({ name, type: `*${serviceName}`, description: nothing }))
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
