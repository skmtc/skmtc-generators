import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { Command } from "commander";
import { cakesPhotoListCommand } from "@/cli/cakes/photo/list.generated.ts";
import { cakesPhotoUpdateCommand } from "@/cli/cakes/photo/update.generated.ts";

export const cakesPhotoGroup = new Command("photo")

  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .addCommand(cakesPhotoListCommand)
  .addCommand(cakesPhotoUpdateCommand);
