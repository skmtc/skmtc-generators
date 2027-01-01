import { exitOnCommanderError } from "@/cli/lib/exit.ts";
import { Command } from "commander";
import { cakesListCommand } from "@/cli/cakes/list.generated.ts";
import { cakesCreateCommand } from "@/cli/cakes/create.generated.ts";
import { cakesGetCommand } from "@/cli/cakes/get.generated.ts";
import { cakesUpdateCommand } from "@/cli/cakes/update.generated.ts";
import { cakesEditCommand } from "@/cli/cakes/edit.generated.ts";
import { cakesDeleteCommand } from "@/cli/cakes/delete.generated.ts";
import { cakesPhotoGroup } from "@/cli/cakes/photo/index.generated.ts";

export const cakesGroup = new Command("cakes")

  .configureHelp({ sortSubcommands: true })
  .exitOverride(exitOnCommanderError)
  .addCommand(cakesListCommand)
  .addCommand(cakesCreateCommand)
  .addCommand(cakesGetCommand)
  .addCommand(cakesUpdateCommand)
  .addCommand(cakesEditCommand)
  .addCommand(cakesDeleteCommand)
  .addCommand(cakesPhotoGroup);
