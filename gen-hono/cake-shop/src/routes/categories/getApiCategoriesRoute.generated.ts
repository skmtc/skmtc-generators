import {getApiCategoriesResponse} from '@/types/getApiCategoriesResponse.generated.ts'
import {getApiCategories} from '@/routes/handlers/categories.ts'
import {type Context, Hono} from 'hono'
import type {AppEnv} from '@/routes/deps.ts'
import {z} from 'zod'

export type GetApiCategoriesInput = { context: Context<AppEnv>,  };

export type GetApiCategoriesResult = { status: 200; body: z.input<typeof getApiCategoriesResponse> };

export type GetApiCategoriesHandler = (input: GetApiCategoriesInput) => GetApiCategoriesResult | Promise<GetApiCategoriesResult>;

export const getApiCategoriesRoute = new Hono<AppEnv>().get('/categories', async (c) => {
      const result = await getApiCategories({ context: c,  })

      switch (result.status) {
        case 200:
        return c.json(getApiCategoriesResponse.parse(result.body), 200)
      }

      
    });
