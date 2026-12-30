import { Router, Request, Response, NextFunction } from "express";
import { getCustomersCustomerIdService } from "@/customers/services.ts";
import { authMiddleware } from "@/_shared/middleware.ts";

export const app = Router();

app.get(
  "/customers/:customerId",
  authMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { customerId } = req.params;

      const result = await getCustomersCustomerIdService({ params: { customerId } })();

      if (!result) {
        return res.status(404).send();
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  },
);
