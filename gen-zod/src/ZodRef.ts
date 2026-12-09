import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { TsSnippet } from "@skmtc/lang-typescript";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { RefParts } from '@skmtc/core/refFns'
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { ZodProjection } from "./ZodProjection.ts";
import type { ZodOptions } from "./base.ts";
import denoJson from "../deno.json" with { type: "json" };
type ConstructorProps = {
  context: GenerateContextType;
  destinationPath: string;
  modifiers: ZodModifiers;
  ref: RefParts;
  /** The originating ref schema node — for fine-grained attribution. */
  schema?: OasSchema | OasRef<"schema">;
  /** The reference names the twin of the model that reads text. */
  coerce?: boolean;
};

/**
 * A `$ref`: the name of its model.
 *
 * Under `coerce` it is the name of the twin of the model that reads text
 * (`limitFromString`). The model itself reads JSON, and refuses the text
 * `10` for a number.
 */
export class ZodRef extends TsSnippet {
  type = "ref" as const;
  modifiers: ZodModifiers;
  name: string;
  /** A reference inside a cycle, which a getter or `z.lazy` above defers (see `isDeferred`). */
  deferred: boolean;
  /** A reference inside a cycle, under a name only a reference has (see `isTypedAsOption`). */
  inCycle: boolean;
  /** See `isCyclic`. */
  cyclic: boolean;
  /**
   * Whether the model renders `z.lazy(...)` as a whole (`ZodProjection.lazy`).
   * Not known for a reference back, whose model is still being built.
   */
  lazyModel: boolean;
  constructor(
    { context, ref, destinationPath, modifiers, schema, coerce = false }:
      ConstructorProps,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: "main",
      }),
      stackTrail: schema?.stackTrail.clone(),
    });

    // A reference back to a model whose projection is being constructed
    // comes back `suspended`; any other reference inside a cycle comes back
    // `inCycle`. Both are deferred, because any model of a cycle can be the
    // first one loaded. `toModelRef` constructs or reuses every other model,
    // and stitches the import, the reference back's included. The options
    // are part of the identity: with them the reference names the twin.
    const options: ZodOptions = coerce ? { coerce: true } : undefined;

    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ZodProjection,
      variant: "main",
      options,
    });

    this.name = modelRef.settings.identifier.name;
    this.modifiers = modifiers;
    this.inCycle = modelRef.suspended || modelRef.inCycle;
    this.deferred = this.inCycle;
    this.cyclic = this.inCycle;
    this.lazyModel = !modelRef.suspended && modelRef.definition.value.lazy;
  }

  override toString(): string {
    return applyModifiers(this.name, this.modifiers, this.cyclic);
  }
}
