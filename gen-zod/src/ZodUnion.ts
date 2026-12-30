import { toStringLiteral, TsSnippet } from "@skmtc/lang-typescript";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toZodValue } from "./Zod.ts";
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { isCyclic, isDeferred } from "./deferred.ts";
import { isTypedAsOption } from "./discriminated.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodUnionArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  schema: OasUnion;
  modifiers: ZodModifiers;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodUnion extends TsSnippet {
  type = "union" as const;
  members: TypeSystemValue[];
  /** The key `z.discriminatedUnion` switches on, as core's `TypeSystemUnion` holds it. */
  discriminator: Maybe<string>;
  /** `z.discriminatedUnion` when every member can be its option, or else `z.union`. */
  content: ZodDiscriminatedUnion | ZodPlainUnion;
  modifiers: ZodModifiers;
  /** See `isDeferred`. */
  deferred: boolean;
  /** See `isCyclic`. */
  cyclic: boolean;

  constructor({
    context,
    generatorKey,
    destinationPath,
    modifiers,
    schema,
    coerce = false,
  }: ZodUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.members = schema.members.map((member) => {
      return toZodValue({
        destinationPath,
        schema: member,
        required: true,
        context,
        coerce,
      });
    });

    // The parsed union says whether its discriminator alone picks the member
    // (`isDiscriminable`). Otherwise, or with a member zod 4 does not type as
    // an option (`isTypedAsOption`), it renders `z.union`, which accepts the same
    // values.
    const key = schema.discriminator.map(({ propertyName }) =>
      schema.isDiscriminable() && this.members.every(isTypedAsOption) ? propertyName : nothing
    );
    const members = new List(this.members);

    this.discriminator = key;
    this.content = key
      .map((key) => new ZodDiscriminatedUnion({ context, key, members }))
      .valueOrElse(() => new ZodPlainUnion({ context, members }));
    this.modifiers = modifiers;
    this.deferred = this.members.some(isDeferred);
    this.cyclic = this.members.some(isCyclic);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    return applyModifiers(`${this.content}`, this.modifiers, this.cyclic);
  }
}

type ZodDiscriminatedUnionArgs = {
  context: GenerateContextType;
  /** The property that says which member a value is. */
  key: string;
  members: List<TypeSystemValue>;
};

/** A union that reads the member from a key: `z.discriminatedUnion('type', [cat, dog])`. */
class ZodDiscriminatedUnion extends SnippetBase {
  key: string;
  members: List<TypeSystemValue>;

  constructor({ context, key, members }: ZodDiscriminatedUnionArgs) {
    super({ context });

    this.key = key;
    this.members = members;
  }

  override toString(): string {
    return `z.discriminatedUnion(${toStringLiteral(this.key)}, [${this.members}])`;
  }
}

type ZodPlainUnionArgs = {
  context: GenerateContextType;
  members: List<TypeSystemValue>;
};

/** A union that tries each member: `z.union([z.string(), z.number()])`. */
class ZodPlainUnion extends SnippetBase {
  members: List<TypeSystemValue>;

  constructor({ context, members }: ZodPlainUnionArgs) {
    super({ context });

    this.members = members;
  }

  override toString(): string {
    return `z.union([${this.members}])`;
  }
}
