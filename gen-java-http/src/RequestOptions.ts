import type { GenerateContextType } from '@skmtc/core/generate'
import { toJacksonType } from '@skmtc/gen-java-jackson'
import { createRecord } from '@skmtc/lang-java/createIdentifier'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { OPTIONS_NAME, toOptionsPath } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'

type RequestOptionsArgs = {
  context: GenerateContextType
  /** The name of the record: `GetApiPetsOptions`. */
  name: string
  /** The method that takes the record, as a reader writes it: `PetsService.getApiPets`. */
  methodName: string
  /** The query parameters and the headers. */
  parameters: NamedParameter[]
}

/**
 * The options of a method: a record with a component for each query
 * parameter and each header, in a file of its own. It renders the
 * parameter that takes it.
 *
 * ```java
 * /**
 *  * The query parameters and the headers of PetsService.getApiPets.
 *  *
 *  * @param limit How many pets to return.
 *  *\/
 * public record GetApiPetsOptions(
 *   Long limit,
 *   String xRequestId
 * ) {}
 * ```
 *
 * A component that is `null` sends no parameter.
 */
export class RequestOptions extends JavaSnippet {
  parameter: JavaParameter

  constructor({ context, name, methodName, parameters }: RequestOptionsArgs) {
    super({ context })

    const destinationPath = toOptionsPath(name)

    this.parameter = new JavaParameter({ name: OPTIONS_NAME, type: name })

    this.defineAndRegister({
      identifier: createRecord(name),
      value: new OptionsRecord({ context, destinationPath, methodName, parameters }),
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type OptionsRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  methodName: string
  parameters: NamedParameter[]
}

/** What follows the name of an options record, and the doc comment above it. */
class OptionsRecord extends JavaSnippet {
  // The doc comment above the declaration: Java's definition reads it here.
  javadoc: JavaDoc
  value: JavaRecord

  constructor({ context, destinationPath, methodName, parameters }: OptionsRecordArgs) {
    super({ context })

    this.javadoc = new JavaDoc({
      text: `The query parameters and the headers of ${methodName}.`,
      params: parameters.map(({ parameter, name }) =>
        new JavaDocParam({ name, text: parameter.description })
      ),
    })

    this.value = new JavaRecord({
      components: parameters.map((named) =>
        new OptionComponent({ context, destinationPath, named })
      ),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type OptionComponentArgs = {
  context: GenerateContextType
  destinationPath: string
  named: NamedParameter
}

/**
 * One component of an options record: `Long limit`. Its type is the one
 * that gen-java-jackson writes for the schema of the parameter, which is
 * a class, so the component can be `null`.
 */
class OptionComponent extends JavaSnippet {
  component: JavaComponent

  constructor({ context, destinationPath, named }: OptionComponentArgs) {
    super({ context })

    this.component = new JavaComponent({
      name: named.name,
      type: toJacksonType({
        schema: named.parameter.toSchema(),
        required: named.parameter.required === true,
        destinationPath,
        context,
      }),
    })
  }

  override toString(): string {
    return `${this.component}`
  }
}
