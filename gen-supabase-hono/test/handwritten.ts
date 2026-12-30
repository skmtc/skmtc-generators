/**
 * The files a project writes by hand beside the generated routes, as source
 * text. The typecheck test writes them next to a run's artifacts.
 *
 * A service gives a task that answers with the result. Its arguments are
 * typed, so the check finds a route that passes the wrong one.
 */

/** The types and the task that each services file starts with. */
const head = `import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import type { Claims } from '@/_shared/middleware.ts'

type Supabase = { supabase: SupabaseClient }

const task = async (): Promise<object> => ({})
`

/** `@/_shared/middleware.ts` */
export const middleware = `import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createMiddleware } from 'hono/factory'

export type Claims = { sub: string }

export const withSupabase = createMiddleware<{ Variables: { supabase: SupabaseClient } }>(async (c, next) => {
  c.set('supabase', createClient('http://localhost', 'key'))
  await next()
})

export const withClaims = createMiddleware<{ Variables: { claims: Claims } }>(async (c, next) => {
  c.set('claims', { sub: 'user' })
  await next()
})
`

/** `@/cakes/services.ts`, for Cake Shop Main. */
export const cakesServices = `${head}
import type { cake } from '@/types/cake.generated.ts'
import type { patchApiCakesCakeIdBody } from '@/types/patchApiCakesCakeIdBody.generated.ts'

type CakeId = Supabase & { params: { cakeId: string } }

export const getCakesApi = (_args: Supabase & { params: { flavor: string; vegan: string; tags: string; limit: string; cursor: string } }) => task
export const postCakesApi = (_args: Supabase & { body: z.infer<typeof cake> }) => task
export const getCakesCakeIdApi = (_args: CakeId) => task
export const putCakesCakeIdApi = (_args: CakeId & { body: z.infer<typeof cake> }) => task
export const patchCakesCakeIdApi = (_args: CakeId & { body: z.infer<typeof patchApiCakesCakeIdBody> }) => task
export const deleteCakesCakeIdApi = (_args: CakeId) => task
export const getCakesCakeIdPhotoApi = (_args: CakeId) => task
export const putCakesCakeIdPhotoApi = (_args: CakeId) => task
`

/** `@/categories/services.ts`, for Cake Shop Main. */
export const categoriesServices = `${head}
export const getCategoriesApi = (_args: Supabase) => task
`

/** `@/customers/services.ts`, for Cake Shop Main. The operation has bearer auth. */
export const customersServices = `${head}
export const getCustomersCustomerIdApi = (_args: Supabase & { claims: Claims; params: { customerId: string } }) => task
`

/** `@/orders/services.ts`, for Cake Shop Main. */
export const ordersServices = `${head}
import type { newOrder } from '@/types/newOrder.generated.ts'

export const postOrdersApi = (_args: Supabase & { body: z.infer<typeof newOrder> }) => task
export const getOrdersOrderIdApi = (_args: Supabase & { params: { orderId: string } }) => task
export const postOrdersOrderIdCancelApi = (_args: Supabase & { params: { orderId: string } }) => task
`

/** `@/teams/services.ts`, for `parameterNamesDocument`. */
export const teamsServices = `${head}
export const getTeamsEnterpriseTeamApi = (_args: Supabase & { params: { 'enterprise-team': string; 'actor.ip': string; export: string } }) => task
export const getTeamsTeamIdMembersApi = (_args: Supabase & { params: { team_id: string; pageSize: string } }) => task
`
