import { TsSnippet } from "@skmtc/lang-typescript";
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toZodValue } from "./Zod.ts";
import { applyModifiers } from "./applyModifiers.ts";
import { isDeferred } from "./deferred.ts";
import { isZodDiscriminable } from "./discriminable.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodUnionArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  /** The union schema: its members, its discriminator, and its trail for attribution. */
  union: OasUnion;
  modifiers: Modifiers;
  generatorKey: GeneratorKey;
};

export class ZodUnion extends TsSnippet {
  type = "union" as const;
  members: TypeSystemValue[];
  discriminator: Maybe<string>;
  /** Whether it renders `z.discriminatedUnion`: the discriminator picks each member, and zod accepts the members. */
  discriminated: boolean;
  modifiers: Modifiers;
  /** See `isDeferred`. */
  deferred: boolean;

  constructor({
    context,
    generatorKey,
    destinationPath,
    union,
    modifiers,
  }: ZodUnionArgs) {
    super({ context, generatorKey, stackTrail: union.stackTrail.clone() });

    this.members = union.members.map((member) => {
      return toZodValue({
        destinationPath,
        schema: member,
        required: true,
        context,
      });
    });

    this.discriminator = union.discriminator.map(({ propertyName }) => propertyName);
    // This clone: a discriminated union only when zod accepts its members
    // (see isZodDiscriminable). Upstream renders one for every discriminator,
    // and three of Cloudflare's fail when the module loads.
    this.discriminated = isZodDiscriminable({ context, union, destinationPath });
    this.modifiers = modifiers;
    this.deferred = this.members.some(isDeferred);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    const members = this.members.map((member) => `${member}`).join(", ");

    const content = this.discriminated
      ? `z.discriminatedUnion("${this.discriminator}", [${members}])`
      : `z.union([${members}])`;

    return applyModifiers(content, this.modifiers);
  }
}
