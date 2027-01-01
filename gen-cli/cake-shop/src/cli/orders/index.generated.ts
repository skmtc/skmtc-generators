import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { Command } from "commander";
import { ordersCreateCommand } from "@/cli/orders/create.generated.ts";
import { ordersGetCommand } from "@/cli/orders/get.generated.ts";
import { ordersCancelCommand } from "@/cli/orders/cancel.generated.ts";

export const ordersGroup = new Command("orders")

  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .addCommand(ordersCreateCommand)
  .addCommand(ordersGetCommand)
  .addCommand(ordersCancelCommand);
