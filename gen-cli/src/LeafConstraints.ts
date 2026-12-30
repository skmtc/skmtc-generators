import type { BodyPropertyShape, PropertyVersion } from './BodyShape.ts'

/** One field option, with its property's version in each member that has its whole path. */
export type CliLeaf = {
  wire: string
  path: string[]
  /** Whether the body requires it (`required` of {@link CliPropertyFieldsArgs}). */
  required: boolean
  versions: PropertyVersion[]
}

/** What the members of a union body give one field option, besides what its top-level property gives (spec R17a). */
export type LeafConstraint = {
  /** The wire names of the options that no member has together with this one. */
  conflicts: string[]
  /** The wire names of the options every member with this one requires (cf's `implies`). */
  implies: string[]
}

/** Arguments for {@link toLeafConstraints}. */
type CliLeafConstraintsArgs = {
  leaves: CliLeaf[]
  /** Whether a member requires a property, so that options of different members conflict. */
  distinct: boolean
  /** The union's properties, each with the members that have it. */
  properties: BodyPropertyShape[]
  /**
   * Where the union's properties are in each option's path: 0 for a union
   * body, the property's depth for a union property (R17b), so the property
   * of an option is the one with the name at that segment.
   */
  depth: number
}

/** Two sets of constraints by wire name, together: the body's, and a union property's own. */
export const mergeConstraints = (
  a: Record<string, LeafConstraint>,
  b: Record<string, LeafConstraint>
): Record<string, LeafConstraint> => {
  const all = [...Object.entries(a), ...Object.entries(b)]

  return Object.fromEntries(
    all.map(([wire]) => {
      const own = all.filter(([other]) => other === wire).map(([, constraint]) => constraint)

      return [
        wire,
        {
          conflicts: [...new Set(own.flatMap(({ conflicts }) => conflicts))],
          implies: [...new Set(own.flatMap(({ implies }) => implies))]
        }
      ]
    })
  )
}

/** How many steps two paths share from the body: `location.lat` and `location.long` share 1. */
const toSharedSteps = (path: string[], other: string[]): number => {
  const index = path.findIndex((key, step) => other[step] !== key)

  return index === -1 ? path.length : index
}

/**
 * What the members of a union body give each field option, as cf's generator
 * reads them (`oneOfConstraints`, `hasProperty`, `requiredProperty`): by the
 * members that have the option's whole path, not only its top-level property.
 * When the members are distinct shapes, two options that no member has
 * together conflict. An option needs another one that the body does not
 * require when every member with the first requires the second, at each step
 * after the objects they share: an object the first one is inside is given.
 * Cloudflare's `hyperdrive create`: `--integration-provider` is in the
 * "with integration" member only, so it conflicts with `--origin-host` and
 * needs `--integration-database-name`.
 *
 * Only an option in fewer members than its top-level property gets them, or
 * one whose top-level property only some members have (`from` in Cloudflare's
 * workflow restart: `--from-count` needs `--from-name`). The top-level
 * property gives the others their conflicts (`UnionProperties`). An option
 * inside an object that each member has alike needs the object's required
 * options by the body check (R36: "required when any --viewport-* flag is
 * set"), as cf's group check does, not by `implies`.
 */
export const toLeafConstraints = ({
  leaves,
  distinct,
  properties,
  depth
}: CliLeafConstraintsArgs): Record<string, LeafConstraint> => {
  const toMembers = (versions: PropertyVersion[]): Set<number> =>
    new Set(versions.map(({ member }) => member))
  /** The members that have the option's property. */
  const toTopMembers = (leaf: CliLeaf): Set<number> =>
    toMembers(
      properties
        .filter(({ name }) => name === leaf.path[depth])
        .flatMap(({ versions }) => versions)
    )
  // By members, not versions: a union property gives a member one version for each of its own members.
  const isMemberSpecific = (leaf: CliLeaf): boolean =>
    toMembers(leaf.versions).size < toTopMembers(leaf).size
  const memberCount = toMembers(properties.flatMap(({ versions }) => versions)).size
  // An option whose top-level property only some members have, as `from` in Cloudflare's
  // workflow restart. One that every member has is checked by its object's group (R36).
  const isInSomeMembers = (leaf: CliLeaf): boolean => toTopMembers(leaf).size < memberCount

  return Object.fromEntries(
    leaves
      .filter(leaf => isMemberSpecific(leaf) || isInSomeMembers(leaf))
      .map(leaf => {
        const members = leaf.versions.map(({ member }) => member)
        const others = leaves.filter(({ wire }) => wire !== leaf.wire)
        const needs = (other: CliLeaf): boolean => {
          const shared = toSharedSteps(leaf.path, other.path)

          // Every version of a member, as a union property gives one for each of its own members.
          return (
            !other.required &&
            members.every(member => {
              const own = other.versions.filter(version => version.member === member)

              return (
                own.length > 0 && own.every(version => version.steps.slice(shared).every(Boolean))
              )
            })
          )
        }

        return [
          leaf.wire,
          {
            // Only an option in fewer members than its top-level property: the property gives the others theirs.
            conflicts:
              distinct && isMemberSpecific(leaf)
                ? others
                    .filter(
                      other => !other.versions.some(({ member }) => members.includes(member))
                    )
                    .map(({ wire }) => wire)
                : [],
            // As cf: an optional object that the option is inside is given.
            implies: others.filter(needs).map(({ wire }) => wire)
          }
        ]
      })
  )
}
