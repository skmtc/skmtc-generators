import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { BloodBlock } from '@skmtc/lang-blood/BloodBlock'
import { BloodIndented } from '@skmtc/lang-blood/BloodIndented'
import { BloodStringLiteral } from '@skmtc/lang-blood/BloodStringLiteral'
import type { BloodJsonUnionMember } from './BloodJsonUnion.ts'
import { DiscriminatorValues } from './DiscriminatorValues.ts'

type BloodJsonUnionCodecArgs = {
  discriminator: Maybe<OasDiscriminator>
  members: BloodJsonUnionMember[]
}

/**
 * How a union is written as JSON and read from it: the functions of its
 * `std.Json`.
 *
 * A union is written as its member. How it is read has two forms:
 *
 * - with a `discriminator`, the value of the property names the member
 *   (`TaggedRead`);
 * - with none, the first member that the JSON fits (`FirstMatchRead`).
 */
export class BloodJsonUnionCodec {
  writes: BloodIndented
  read: BloodIndented

  constructor({ discriminator, members }: BloodJsonUnionCodecArgs) {
    this.writes = new BloodIndented(
      new BloodIndented(new BloodBlock(members.map(({ name }) => new MemberWrite(name)))),
    )

    this.read = new BloodIndented(
      new BloodIndented(
        discriminator
          .map((tag) => new TaggedRead({ discriminator: tag, members }))
          .valueOr(new FirstMatchRead(members)),
      ),
    )
  }

  toString(): string {
    return `{
    fn to_json(x: Self, mut out: [u8], mut at: u64) {
        match x ${`${this.writes}`.trimStart()}
    }

    fn from_json(bytes: [u8], mut at: u64) -> Self fails { std.json.Bad } {
        std.Json.from_json_at(bytes, mut at, 0)?
    }

    fn from_json_at(bytes: [u8], mut at: u64, depth: u64) -> Self fails { std.json.Bad } {
${this.read}
    }

    fn absent() -> Self fails { std.json.Bad } {
        fail std.json.Bad { at: 0, expected: "a member of the union", found: .Missing }
    }
}`
  }
}

/** The arm that writes one member. */
class MemberWrite {
  variant: string

  constructor(variant: string) {
    this.variant = variant
  }

  toString(): string {
    return `.${this.variant}(value) => std.Json.to_json(value, mut out, mut at),`
  }
}

type TaggedReadArgs = {
  discriminator: OasDiscriminator
  members: BloodJsonUnionMember[]
}

/**
 * The value of the discriminator names the member, and the member reads the
 * whole object. The derive has a form for a tag, `@std.Json(tag: "kind")`,
 * but it refuses a member that declares the property, as OpenAPI has it.
 */
class TaggedRead {
  property: BloodStringLiteral
  arms: BloodBlock

  constructor({ discriminator, members }: TaggedReadArgs) {
    this.property = new BloodStringLiteral(discriminator.propertyName)

    const { byMember } = new DiscriminatorValues({
      discriminator,
      members: members.map(({ schema }) => schema),
    })

    this.arms = new BloodBlock([
      ...members
        .map(({ name }, index) => ({ variant: name, values: byMember[index] }))
        // A member that no value names has no arm.
        .filter(({ values }) => values.length > 0)
        .map((named) => new TaggedMemberRead(named)),
      new NoMemberRead(this.property),
    ])
  }

  toString(): string {
    return `match std.json.Cursor.new(bytes[at..]).field(${this.property})?.as_str()? ${this.arms}`
  }
}

/** The arm for a value of the discriminator that names no member. */
class NoMemberRead {
  property: BloodStringLiteral

  constructor(property: BloodStringLiteral) {
    this.property = property
  }

  toString(): string {
    return `_ => fail std.json.Bad { at, field: .Some(${this.property}), expected: "a member of the union", found: .Str },`
  }
}

type TaggedMemberReadArgs = {
  variant: string
  values: string[]
}

/** The arm that reads one member: the values that name it, and its variant. */
class TaggedMemberRead {
  values: List<BloodStringLiteral>
  variant: string

  constructor({ variant, values }: TaggedMemberReadArgs) {
    this.variant = variant
    this.values = new List(values.map((value) => new BloodStringLiteral(value)), ' | ')
  }

  toString(): string {
    return `${this.values} => .${this.variant}(std.Json.from_json_at(bytes, mut at, depth)?),`
  }
}

/** Each member in the order of the document: the first that the JSON fits. */
class FirstMatchRead {
  attempts: List<MemberAttempt>

  constructor(members: BloodJsonUnionMember[]) {
    this.attempts = new List(members.map(({ name }) => new MemberAttempt(name)), '\n')
  }

  toString(): string {
    return `let start = at
${this.attempts}
fail std.json.Bad { at, expected: "a member of the union", found: .Other }`
  }
}

/** The line that reads one member, or goes back to the start for the next one. */
class MemberAttempt {
  variant: string

  constructor(variant: string) {
    this.variant = variant
  }

  toString(): string {
    return `try { return .${this.variant}(std.Json.from_json_at(bytes, mut at, depth)?) } catch { std.json.Bad { .. } => at = start }`
  }
}
