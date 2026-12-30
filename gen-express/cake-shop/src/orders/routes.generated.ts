import { Router, Request, Response, NextFunction } from "express";
import { newOrder } from "@/types/newOrder.generated.ts";
import * as v from "valibot";
import {
  postOrdersService,
  getOrdersOrderIdService,
  postOrdersOrderIdCancelService,
} from "@/orders/services.ts";

export const app = Router();

app.post("/orders", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = v.parse(newOrder, req.body);

    const result = await postOrdersService({ body })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.get("/orders/:orderId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orderId } = req.params;

    const result = await getOrdersOrderIdService({ params: { orderId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.post("/orders/:orderId/cancel", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orderId } = req.params;

    const result = await postOrdersOrderIdCancelService({ params: { orderId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
