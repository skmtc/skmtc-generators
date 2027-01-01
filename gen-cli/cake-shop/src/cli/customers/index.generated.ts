import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { Command } from "commander";
import { customersGetCommand } from "@/cli/customers/get.generated.ts";

export const customersGroup = new Command("customers")

  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .addCommand(customersGetCommand);
