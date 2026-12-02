import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import { RsList } from '@skmtc/lang-rust/RsList'
import { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { toStringLiteral } from '@skmtc/lang-rust/toStringLiteral'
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

/** The `match` on the value of the property, with an arm for each member. */
class TagMatch {
  property: string
  arms: RsBlock

  constructor({ discriminator, variants }: TagDecodeFunctionArgs) {
    this.property = toStringLiteral(discriminator.propertyName)

    this.arms = new RsBlock([
      ...variants.map((variant) => new TagArm({ discriminator, variant })),
      new TagMismatchArm(discriminator.propertyName),
    ])
  }

  toString(): string {
    return `match value.get(${this.property}).and_then(serde_json::Value::as_str) ${this.arms}`
  }
}

type TagArmArgs = {
  discriminator: OasDiscriminator
  variant: TaggedVariant
}

/** The arm of one member: the values of the property that name it, and its variant. */
class TagArm {
  values: RsList<string>
  variant: string

  constructor({ discriminator, variant }: TagArmArgs) {
    this.values = new RsList(
      new DiscriminatorValues({ discriminator, member: variant.member }).values.map(toStringLiteral),
      { separator: ' | ' },
    )

    this.variant = variant.name
  }

  toString(): string {
    return `Some(${this.values}) => serde_json::from_value(value).map(Self::${this.variant}).map_err(serde::de::Error::custom),`
  }
}

/** The arm of a value that names no member, and of a JSON value with no such property. */
class TagMismatchArm {
  message: string

  constructor(propertyName: string) {
    this.message = toStringLiteral(`\`${propertyName}\` names no member of the union`)
  }

  toString(): string {
    return `_ => Err(serde::de::Error::custom(${this.message})),`
  }
}

type DiscriminatorValuesArgs = {
  discriminator: OasDiscriminator
  member: OasSchema | OasRef<'schema'>
}

/**
 * What the discriminator says about one member: the values of the property
 * that name it. They are the keys of `mapping` that point at the member.
 * With no such key, the name of the member's schema is the one value, as
 * OpenAPI has it.
 */
class DiscriminatorValues {
  values: string[]

  constructor({ discriminator, member }: DiscriminatorValuesArgs) {
    const name = member.isRef() ? member.refName : member.type

    // A target is a `$ref` or the name of a schema. Some documents write
    // an object there: as text it names no member, so the run goes on.
    const mapped = Object.entries(discriminator.mapping ?? {})
      .filter(([, target]) => target === name || `${target}`.endsWith(`/${name}`))
      .map(([value]) => value)

    this.values = mapped.length === 0 ? [name] : mapped
  }
}
