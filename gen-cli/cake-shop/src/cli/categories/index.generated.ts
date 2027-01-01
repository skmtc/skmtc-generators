import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { Command } from "commander";
import { categoriesListCommand } from "@/cli/categories/list.generated.ts";

export const categoriesGroup = new Command("categories")

  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .addCommand(categoriesListCommand);
