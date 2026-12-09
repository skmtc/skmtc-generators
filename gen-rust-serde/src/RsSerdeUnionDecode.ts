import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { OasString } from '@skmtc/core/OasString'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import { RsList } from '@skmtc/lang-rust/RsList'
import { RsStringLiteral } from '@skmtc/lang-rust/RsStringLiteral'
import { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { SERDE_TRAITS } from './RsSerdeDerive.ts'

/**
 * How serde reads a union with no `discriminator`: the compiler writes
 * `Deserialize`, and serde takes the first variant that the JSON fits.
 */
export class RsSerdeDerivedDecode {
  serdeTraits: string[] = SERDE_TRAITS
  implementations: RsTraitImpl[] = []
}

/** A member of a union as its variant: the name of the variant and the schema. */
type TaggedVariant = {
  name: string
  member: OasSchema | OasRef<'schema'>
}

type RsSerdeTagDecodeArgs = {
  discriminator: OasDiscriminator
  variants: TaggedVariant[]
}

/**
 * How serde reads a union with a `discriminator`: the value of that
 * property names the variant.
 *
 * ```rust
 * impl<'de> Deserialize<'de> for Pet {
 *     fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
 *         let value = serde_json::Value::deserialize(deserializer)?;
 *
 *         match value.get("kind").and_then(serde_json::Value::as_str) {
 *             Some("cat") => serde_json::from_value(value).map(Self::Cat).map_err(serde::de::Error::custom),
 *             Some("dog") => serde_json::from_value(value).map(Self::Dog).map_err(serde::de::Error::custom),
 *             _ => Err(serde::de::Error::custom("`kind` names no member of the union")),
 *         }
 *     }
 * }
 * ```
 *
 * It is written by hand because serde's own form (`#[serde(tag = "kind")]`)
 * takes the property out of the value before the member reads it. OpenAPI
 * has each member declare the property, so a member would then fail for a
 * field that is not there. Here the member reads the whole value. Only
 * `Serialize` is derived, and a member writes its own property.
 */
export class RsSerdeTagDecode {
  serdeTraits: string[] = ['Serialize']
  implementations: RsTraitImpl[]

  constructor({ discriminator, variants }: RsSerdeTagDecodeArgs) {
    this.implementations = [
      new RsTraitImpl({
        generics: ["'de"],
        trait: "Deserialize<'de>",
        body: new RsBlock([new TagDecodeFunction({ discriminator, variants })]),
      }),
    ]
  }
}

type TagDecodeFunctionArgs = {
  discriminator: OasDiscriminator
  variants: TaggedVariant[]
}

/** The function of `Deserialize`: it reads the JSON, and then the member that the property names. */
class TagDecodeFunction {
  body: RsBlock

  constructor({ discriminator, variants }: TagDecodeFunctionArgs) {
    this.body = new RsBlock(
      [new JsonRead(), new TagMatch({ discriminator, variants })],
      { separator: '\n\n' },
    )
  }

  toString(): string {
    return `fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> ${this.body}`
  }
}

/** The statement that reads the JSON as it is, so that the property can be read before the member. */
class JsonRead {
  toString(): string {
    return 'let value = serde_json::Value::deserialize(deserializer)?;'
  }
}

/**
 * The `match` on the value of the property, with an arm for each member
 * that a value names. A member that no value names gets no arm.
 */
class TagMatch {
  property: RsStringLiteral
  arms: RsBlock

  constructor({ discriminator, variants }: TagDecodeFunctionArgs) {
    this.property = new RsStringLiteral(discriminator.propertyName)

    this.arms = new RsBlock([
      ...variants
        .map(({ name, member }) => new DiscriminatorValues({ discriminator, member, variant: name }))
        .filter(({ values }) => values.length > 0)
        .map((named) => new TagArm(named)),
      new TagMismatchArm(discriminator.propertyName),
    ])
  }

  toString(): string {
    return `match value.get(${this.property}).and_then(serde_json::Value::as_str) ${this.arms}`
  }
}

/** The arm of one member: the values of the property that name it, and its variant. */
class TagArm {
  values: RsList<RsStringLiteral>
  variant: string

  constructor({ values, variant }: DiscriminatorValues) {
    this.values = new RsList(
      values.map((value) => new RsStringLiteral(value)),
      { separator: ' | ' },
    )

    this.variant = variant
  }

  toString(): string {
    return `Some(${this.values}) => serde_json::from_value(value).map(Self::${this.variant}).map_err(serde::de::Error::custom),`
  }
}

/** The arm of a value that names no member, and of a JSON value with no such property. */
class TagMismatchArm {
  message: RsStringLiteral

  constructor(propertyName: string) {
    this.message = new RsStringLiteral(new MismatchMessage(propertyName))
  }

  toString(): string {
    return `_ => Err(serde::de::Error::custom(${this.message})),`
  }
}

/** What the error says when the value of the property names no member. */
class MismatchMessage {
  propertyName: string

  constructor(propertyName: string) {
    this.propertyName = propertyName
  }

  toString(): string {
    return `\`${this.propertyName}\` names no member of the union`
  }
}

type DiscriminatorValuesArgs = {
  discriminator: OasDiscriminator
  member: OasSchema | OasRef<'schema'>
  /** The name of the variant of the member. */
  variant: string
}

/**
 * What the discriminator says about one member: the values of the property
 * that name it. They are the keys of `mapping` that point at the member.
 * With no such key, they are the values that the member allows for the
 * property itself (`kind: { enum: ['cat'] }`). With neither, the name of
 * the member's schema is the one value, as OpenAPI has it.
 *
 * The parser makes an inline member a component with a name from its
 * place (`Pet_oneOf_0`), which no JSON has as a value. So the values of
 * the member come before that name.
 *
 * A member that is not a `$ref` has no name, and `mapping` cannot point at
 * it. Only its own values name it.
 */
class DiscriminatorValues {
  values: string[]
  variant: string

  constructor({ discriminator, member, variant }: DiscriminatorValuesArgs) {
    this.variant = variant

    const names = member.isRef() ? [member.refName] : []

    // A target is a `$ref` or the name of a schema. Some documents write
    // an object there: as text it names no member, so the run goes on.
    const mapped = Object.entries(discriminator.mapping ?? {})
      .filter(([, target]) =>
        names.some((name) => target === name || `${target}`.endsWith(`/${name}`))
      )
      .map(([value]) => value)

    const target = member.resolve()

    const property = target instanceof OasObject
      ? target.properties?.[discriminator.propertyName]?.resolve()
      : undefined

    const own = property instanceof OasString
      ? property.enums
        .map((values: (string | null)[]) => values.filter((value) => value !== null))
        .valueOr([])
      : []

    this.values = [mapped, own, names].find((values) => values.length > 0) ?? []
  }
}
