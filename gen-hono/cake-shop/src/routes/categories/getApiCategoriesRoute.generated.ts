import {category} from '@/types/category.generated.ts'
import {z} from 'zod'
import {getApiCategories} from '@/routes/handlers/categories.ts'
import {type Context, Hono} from 'hono'
import type {AppEnv} from '@/routes/deps.ts'

export const getApiCategoriesResponse200 = z.array(category);

export type GetApiCategoriesInput = { context: Context<AppEnv>,  };

export type GetApiCategoriesResult = { status: 200; body: z.input<typeof getApiCategoriesResponse200> };

export type GetApiCategoriesHandler = (input: GetApiCategoriesInput) => GetApiCategoriesResult | Promise<GetApiCategoriesResult>;

export const getApiCategoriesRoute = new Hono<AppEnv>().get('/categories', async (c) => {
      const result = await getApiCategories({ context: c,  })

      switch (result.status) {
        case 200:
        return c.json(getApiCategoriesResponse200.parse(result.body), 200)
      }

      
    });
