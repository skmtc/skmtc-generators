import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import invariant from 'tiny-invariant'
import { DefaultPlacesBase, hasCommand, toDottedName, toNameByParameter } from './base.ts'
import { CliWords } from './CliWords.ts'
import { CommandPlace } from './CommandPlace.ts'

/** The name of a POST that is not an action (spec §5.2). */
const CREATE = 'create'

/** Arguments for {@link DefaultPlace}. */
type DefaultPlaceArgs = {
  operation: OasOperation
  /** The `group` that the defaults write for the command. `nothing`: the path names its groups. */
  group: Maybe<string>
  /** The `name` that the defaults write for the command. `nothing`: method and path name it. */
  name: Maybe<string>
}

/**
 * Where the enrichment defaults put one command (spec §4.1): the place that
 * method and path give it, or the place of the `group` and the `name` that
 * the defaults write for it.
 */
export class DefaultPlace {
  operation: OasOperation
  group: Maybe<string>
  name: Maybe<string>
  /** The place that a run gives the command with these two settings. */
  place: CommandPlace
  /** The parameters of the path, as words, in the order of the path. */
  parameters: string[]

  constructor({ operation, group, name }: DefaultPlaceArgs) {
    this.operation = operation
    this.group = group
    this.name = name
    this.place = new CommandPlace({ operation, enrichment: new Present({ group, name }) })
    this.parameters = [...operation.path.matchAll(/\{([^}]+)\}/g)].map(([, text]) => new CliWords({ text }).kebab)
  }
}

/**
 * The default place of each command of the document (spec §4.1), with the
 * two usual clashes of R5 and R6 settled:
 *
 * - An action whose word is also a group is `create` in that group.
 *   `POST /customers/{id}/wallets` beside `GET /customers/{id}/wallets` is
 *   `customers wallets create`.
 * - Of the commands that then have one name in one group, the one with the
 *   fewest path parameters keeps the name, and of two with the same number,
 *   the first in the document. Each other one gets its last path parameter
 *   that the keeper does not have: `GET /assets/{code}` beside
 *   `GET /assets/{id}` is `assets get-by-code`.
 *
 * It does not check that a name it makes is free. A name that is still
 * taken stops the run (spec R5, R6).
 *
 * It is a projection so that the engine builds it one time for a document:
 * the defaults of each operation insert it, and each insert after the first
 * finds it. Only the defaults insert it, and they write no file, so it
 * renders nothing.
 */
export class DefaultPlaces extends DefaultPlacesBase {
  /** The place of each command, by its operation. An operation whose path cannot name a command is not in it. */
  byOperation: Map<OasOperation, DefaultPlace>

  constructor(args: ParamsProjectionConstructorArgs) {
    super(args)

    const { document } = args.context

    // The entry is an OpenAPI operation entry, so the document is always OpenAPI.
    invariant(document.type === 'oas', 'gen-cli reads an OpenAPI document only')

    const byPath = document.value.operations.filter(hasCommand).flatMap((operation) => {
      try {
        return [new DefaultPlace({ operation, group: nothing, name: nothing })]
      } catch {
        // A path segment with no letters or digits names nothing. The defaults of that operation report it.
        return []
      }
    })
    const groups = new Set(byPath.flatMap(({ place }) => place.groups.map(({ key }) => key)))
    const created = byPath.map((command) => {
      const { operation, place } = command

      // The key of a group is the path of a command with its name.
      return place.action && groups.has(place.path)
        ? new DefaultPlace({
          operation,
          group: new Present(
            [...place.groups.map(({ name }) => name.kebab), place.name.kebab]
              .reduce((parent, name) => toDottedName({ parent, name })),
          ),
          name: new Present(CREATE),
        })
        : command
    })
    const settled = [...Map.groupBy(created, ({ place }) => place.path).values()].flatMap((commands) => {
      // The first of two with the same number of parameters stays the keeper.
      const keeper = commands.reduce((fewest, command) =>
        command.parameters.length < fewest.parameters.length ? command : fewest
      )

      return commands.map((command) =>
        Maybe.fromUndefined(command.parameters.filter((parameter) => !keeper.parameters.includes(parameter)).at(-1))
          .map((parameter) =>
            new DefaultPlace({
              operation: command.operation,
              group: command.group,
              name: new Present(toNameByParameter({ name: command.place.name.kebab, parameter })),
            })
          )
          .valueOr(command)
      )
    })

    this.byOperation = new Map(settled.map((command) => [command.operation, command]))
  }

  override toString(): string {
    return ''
  }
}
