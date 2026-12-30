import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasNumber } from '@skmtc/core/OasNumber'
import { TsSnippet } from '@skmtc/lang-typescript'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { ZodConstraint } from "./ZodConstraints.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodNumberArgs = {
  context: GenerateContextType;
  modifiers: ZodModifiers;
  schema: OasNumber;
  destinationPath: WorkspacePath;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodNumber extends TsSnippet {
  type = "number" as const;
  modifiers: ZodModifiers;
  enums: Maybe<number[] | (number | null)[]>;
  constraints: List<ZodConstraint>;
  /** See `ToZodValue`. */
  coerce: boolean;
  constructor(
    { context, modifiers, schema, destinationPath, generatorKey, coerce = false }:
      ZodNumberArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.modifiers = modifiers;
    this.enums = schema.enums;
    this.coerce = coerce;
    const minimum = schema.minimum.map((value) =>
      new ZodConstraint({ context, name: schema.exclusiveMinimum ? "gt" : "gte", value })
    );
    const maximum = schema.maximum.map((value) =>
      new ZodConstraint({ context, name: schema.exclusiveMaximum ? "lt" : "lte", value })
    );
    const multipleOf = schema.multipleOf.map((value) =>
      new ZodConstraint({ context, name: "multipleOf", value })
    );

    this.constraints = new List([minimum, maximum, multipleOf], "");

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    // An empty `enum: []` accepts nothing, and `z.union([])` does not
    // type-check.
    const literals = this.enums.map((enums) =>
      enums.length === 0
        ? "z.never()"
        : enums.length === 1
        ? `z.literal(${enums[0]})`
        : `z.union([${enums.map((e) => `z.literal(${e})`).join(", ")}])`
    );

    // `Number("")` is 0, so blank text is made absent before it is read.
    const content = this.coerce
      ? `z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.coerce.number()${this.constraints})`
      : `z.number()${this.constraints}`;

    return applyModifiers(literals.valueOr(content), this.modifiers);
  }
}
