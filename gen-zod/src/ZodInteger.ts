import { TsSnippet } from '@skmtc/lang-typescript'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasInteger } from '@skmtc/core/OasInteger'
import { ZodConstraint } from "./ZodConstraints.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodIntegerArgs = {
  context: GenerateContextType;
  schema: OasInteger;
  modifiers: ZodModifiers;
  destinationPath: WorkspacePath;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodInteger extends TsSnippet {
  type = "integer" as const;
  modifiers: ZodModifiers;
  format: Maybe<"int32" | "int64">;
  enums: Maybe<number[] | (number | null)[]>;
  constraints: List<ZodConstraint>;
  /** See `ToZodValue`. */
  coerce: boolean;
  constructor(
    { context, schema, modifiers, destinationPath, generatorKey, coerce = false }:
      ZodIntegerArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.format = schema.format;
    this.enums = schema.enums;
    this.coerce = coerce;
    this.modifiers = modifiers;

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
      ? `z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.coerce.number().int()${this.constraints})`
      : `z.number().int()${this.constraints}`;

    return applyModifiers(literals.valueOr(content), this.modifiers);
  }
}
