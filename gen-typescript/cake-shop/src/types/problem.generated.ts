import type { ProblemPropertiesErrorsItems } from "@/types/problemPropertiesErrorsItems.generated.ts";

export type Problem = {
  type?: string | undefined;
  title: string;
  status: number;
  detail?: string | undefined;
  errors?: Array<ProblemPropertiesErrorsItems> | undefined;
};
