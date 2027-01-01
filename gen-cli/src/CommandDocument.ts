import { Maybe, Nothing, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { Availability, ParameterOverride, PropertyOverride } from './enrichments.ts'
import invariant from 'tiny-invariant'
import type { ExtensionProblem } from './CheckedExtensions.ts'
import { GroupChain } from './CommandPlace.ts'
import { ForgeExtensions } from './ForgeExtensions.ts'
import { OperationVendorExtensions } from './VendorExtensions.ts'

/** Arguments for {@link CommandDocument}. */
type CommandDocumentArgs = {
  /** The operation the command calls. */
  operation: OasOperation
  /** The operation's own extensions, or the keys of one `x-forge-aliases` entry. */
  extensionFields: Readonly<Record<string, unknown>>
}

/**
 * What the document says about one command: the keys of an Operation Object,
 * or of one `x-forge-aliases` entry, which has the same keys. For each
 * setting the `x-forge-*` key wins over the `x-fern-*` key that Forge maps to
 * it (spec R0).
 *
 * It is the one reader of these keys. The enrichment defaults are written
 * from it, one variant for each command of the operation.
 */
export class CommandDocument {
  group: Maybe<string[]>
  name: Maybe<string>
  hidden: Maybe<boolean>
  availability: Maybe<Availability>
  /** The confirmation sentence. */
  confirm: Maybe<string>
  epilogue: Maybe<string>
  /** The `x-forge-params` entries that name a parameter, by wire name. */
  parameters: Record<string, ParameterOverride>
  /** The `x-forge-params` entries that name no parameter: each is the override of the body property it names (spec R17d). */
  properties: Record<string, PropertyOverride>
  /** One for each `x-forge-aliases` entry that is a command (spec R3a). `nothing` when the operation has no aliases. */
  aliases: Maybe<CommandDocument[]>
  /**
   * What the document says about each command of the operation, by variant
   * (spec R3a). `main` is the first alias, or the operation's own keys when
   * it has no aliases. Each other alias has the variant of its full name in
   * kebab-case: `workflows-instances-resume`. Empty for `x-forge-aliases: []`.
   */
  variants: Record<string, CommandDocument>
  /** A sentence for each value left out: the command logs it as a warning. */
  problems: ExtensionProblem[]

  constructor({ operation, extensionFields }: CommandDocumentArgs) {
    const forge = new ForgeExtensions({ extensionFields })
    const vendor = new OperationVendorExtensions({ extensionFields })
    const parameterNames = operation.toParams().map(({ name }) => name)
    const overrides = Object.entries(forge.parameters)

    this.group = forge.group.or(vendor.group)
    this.name = forge.name.or(vendor.name)
    this.hidden = forge.hidden
    this.availability = forge.availability.or(vendor.availability)
    this.confirm = forge.confirm
    this.epilogue = forge.epilogue
    this.parameters = Object.fromEntries(overrides.filter(([name]) => parameterNames.includes(name)))
    this.properties = Object.fromEntries(
      overrides
        .filter(([name]) => !parameterNames.includes(name))
        .map(([name, { array: _array, ...override }]) => [name, { ...override, option: nothing }]),
    )
    // As Forge: an entry without a group or a name is no command.
    this.aliases = forge.aliases.map((entries) =>
      entries
        .map((entry) => new CommandDocument({ operation, extensionFields: entry }))
        .filter(({ group, name }) => group.valueOr([]).length > 0 && name.valueOr('') !== '')
    )
    this.problems = forge.problems

    const [main, ...others] = this.aliases.valueOr([this])
    // The words of the command's full name, in kebab-case, as the command line has them. The document
    // author writes the names, and a variant name is a key of the config: `createToken` is `create-token`.
    const named = others.map((alias): [string, CommandDocument] => {
      // The command is the last name, so the key of the chain has each name of the command.
      const { group: command } = new GroupChain({ names: [...alias.group.valueOr([]), alias.name.valueOr('')] })

      invariant(!Nothing.is(command), 'an alias that is a command has a name')

      return [command.inner.key.replaceAll('/', '-'), alias]
    })

    this.variants = Object.fromEntries(
      Maybe.fromUndefined(main)
        .map((first): [string, CommandDocument][] => [['main', first], ...named])
        .valueOr(named),
    )
  }
}
