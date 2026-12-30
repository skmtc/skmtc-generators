import { Router, Request, Response, NextFunction } from "express";
import {
  getCakesService,
  postCakesService,
  getCakesCakeIdService,
  putCakesCakeIdService,
  patchCakesCakeIdService,
  deleteCakesCakeIdService,
  getCakesCakeIdPhotoService,
  putCakesCakeIdPhotoService,
} from "@/cakes/services.ts";
import { cake } from "@/types/cake.generated.ts";
import * as v from "valibot";
import { patchApiCakesCakeIdBody } from "@/types/patchApiCakesCakeIdBody.generated.ts";

export const app = Router();

app.get("/cakes", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { flavor, vegan, tags, limit, cursor } = req.query;

    const result = await getCakesService({ params: { flavor, vegan, tags, limit, cursor } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.post("/cakes", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = v.parse(cake, req.body);

    const result = await postCakesService({ body })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.get("/cakes/:cakeId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    const result = await getCakesCakeIdService({ params: { cakeId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.put("/cakes/:cakeId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    const body = v.parse(cake, req.body);

    const result = await putCakesCakeIdService({ body, params: { cakeId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.patch("/cakes/:cakeId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    const body = v.parse(patchApiCakesCakeIdBody, req.body);

    const result = await patchCakesCakeIdService({ body, params: { cakeId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
app.delete("/cakes/:cakeId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    await deleteCakesCakeIdService({ params: { cakeId } })();

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
app.get("/cakes/:cakeId/photo", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    await getCakesCakeIdPhotoService({ params: { cakeId } })();

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
app.put("/cakes/:cakeId/photo", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { cakeId } = req.params;

    const result = await putCakesCakeIdPhotoService({ params: { cakeId } })();

    if (!result) {
      return res.status(404).send();
    }

    res.json(result);
  } catch (error) {
    next(error);
  }
});
