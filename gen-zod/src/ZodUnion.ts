import { toStringLiteral, TsSnippet } from "@skmtc/lang-typescript";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toZodValue } from "./Zod.ts";
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { isCyclic, isDeferred } from "./deferred.ts";
import { isTypedAsOption } from "./discriminated.ts";

type ZodUnionArgs = {
  context: GenerateContextType;
  destinationPath: string;
  schema: OasUnion;
  modifiers: ZodModifiers;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodUnion extends TsSnippet {
  type = "union" as const;
  members: TypeSystemValue[];
  /** The key `z.discriminatedUnion` switches on, when every member can be its option. */
  discriminator: string | undefined;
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
    this.discriminator = schema.isDiscriminable() && this.members.every(isTypedAsOption)
      ? schema.discriminator?.propertyName
      : undefined;
    this.modifiers = modifiers;
    this.deferred = this.members.some(isDeferred);
    this.cyclic = this.members.some(isCyclic);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    const members = this.members.map((member) => `${member}`).join(", ");

    const content = this.discriminator
      ? `z.discriminatedUnion(${toStringLiteral(this.discriminator)}, [${members}])`
      : `z.union([${members}])`;

    return applyModifiers(content, this.modifiers, this.cyclic);
  }
}
