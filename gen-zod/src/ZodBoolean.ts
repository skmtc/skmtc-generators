import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { Maybe } from '@skmtc/core/Nothing'
import { TsSnippet } from "@skmtc/lang-typescript";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodBooleanArgs = {
  context: GenerateContextType;
  modifiers: ZodModifiers;
  /**
   * The parsed boolean schema. Carries `enums` (the boolean values
   * the schema constrains to) so a single-value enum can be emitted
   * as `z.literal(true)` / `z.literal(false)` rather than a wider
   * `z.boolean()`. Without this, discriminated unions on literal
   * booleans lose their narrowing at the consumer's type level —
   * friction #17 in the FieldPlan dogfood log.
   */
  schema: OasBoolean;
  destinationPath: WorkspacePath;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodBoolean extends TsSnippet {
  type = "boolean" as const;
  modifiers: ZodModifiers;
  enums: Maybe<boolean[] | (boolean | null)[]>;
  /** See `ToZodValue`. */
  coerce: boolean;

  constructor(
    { context, modifiers, schema, destinationPath, generatorKey, coerce = false }:
      ZodBooleanArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.modifiers = modifiers;
    this.enums = schema.enums;
    this.coerce = coerce;

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    // Matches the same `length === 1` → `z.literal(...)` shape used
    // by `ZodNumber`, `ZodInteger`, and `ZodString`. Multi-value
    // enums on a boolean (`enum: [true, false]`) carry no extra
    // information vs an unconstrained boolean — fall through to
    // `z.boolean()`. An empty `enum: []` accepts nothing.
    const literal = this.enums.map((enums) =>
      enums.length === 0
        ? "z.never()"
        : enums.length === 1
        ? `z.literal(${enums[0]})`
        : `z.boolean()`
    );

    return applyModifiers(
      literal.valueOr(this.coerce ? `z.stringbool()` : `z.boolean()`),
      this.modifiers,
    );
  }
}
