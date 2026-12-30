import * as v from "valibot";

export const orderStatus = v.picklist(["placed", "baking", "ready", "delivered", "cancelled"]);
