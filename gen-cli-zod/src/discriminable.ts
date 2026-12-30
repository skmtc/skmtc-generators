import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { GenerateContextType } from '@skmtc/core/generate'
import { ZodProjection } from "./ZodProjection.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type IsZodDiscriminableArgs = {
  context: GenerateContextType;
  union: OasUnion;
  destinationPath: WorkspacePath;
};

/**
 * Whether the union renders `z.discriminatedUnion`. zod 4 throws, at the
 * first parse or when the module loads, unless the discriminator alone picks
 * each member (`OasUnion.isDiscriminable`). This clone refuses three more
 * cases that come from how it renders a member:
 *
 * - an object with `additionalProperties` renders `z.object(...).and(z.record(...))`,
 *   an intersection, which zod cannot discriminate;
 * - a `readOnly` discriminator is left out of the object, as every
 *   `readOnly` property is;
 * - a member zod 4 does not type as an option, as stock gen-zod's
 *   `isTypedAsOption` refuses: a reference inside a cycle (one back to a
 *   pending model, or any other), or one to a model that renders `z.lazy`
 *   as a whole. Its type then runs through a model typed `z.ZodType<T>`,
 *   which has no discriminator in its type, and `deno check` fails (TS2345).
 *
 * Otherwise the union renders as a plain `z.union`, which accepts the same
 * values and only reports a mismatch less precisely.
 */
export const isZodDiscriminable = ({ context, union, destinationPath }: IsZodDiscriminableArgs): boolean => {
  return union.isDiscriminable() &&
    union.discriminator
      .map(({ propertyName }) =>
        union.members.every((member) => rendersObjectWithKey(context, member, propertyName, destinationPath))
      )
      .valueOr(false);
};

/** Whether a member renders a plain `z.object(...)` that has `key`, followed through references. */
const rendersObjectWithKey = (
  context: GenerateContextType,
  member: OasSchema | OasRef<"schema">,
  key: string,
  destinationPath: WorkspacePath,
): boolean => {
  if (member.isRef()) {
    // The member's ZodRef makes this same call; it is memoized.
    const modelRef = toModelRef({ context, ref: member, destinationPath, projection: ZodProjection, variant: "main" });
    const lazyModel = !modelRef.suspended && modelRef.definition.value.lazy;

    return !(modelRef.suspended || modelRef.inCycle || lazyModel) &&
      rendersObjectWithKey(context, member.resolveOnce(), key, destinationPath);
  }

  if (member.type !== "object" || !member.additionalProperties.isNothing() || !Object.hasOwn(member.properties, key)) {
    return false;
  }

  return !member.properties[key].isReadOnly();
};
