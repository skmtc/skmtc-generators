/**
 * The files a project writes by hand beside the generated routes, as source
 * text. The typecheck test writes them next to a run's artifacts.
 *
 * A service gives a task that answers with the result. Its arguments are
 * typed, so the check finds a route that passes the wrong one.
 */

/** The types and the task that each services file starts with. */
const head = `import type { Request } from 'express'
import type * as v from 'valibot'

type Path = Request['params'][string]
type Query = Request['query'][string]

const task = async (): Promise<object> => ({})
`

/** `@/_shared/middleware.ts` */
export const middleware = `import type { RequestHandler } from 'express'

export const authMiddleware: RequestHandler = (_req, _res, next) => next()
`

/** `@/cakes/services.ts`, for Cake Shop Main. */
export const cakesServices = `${head}
import type { cake } from '@/types/cake.generated.ts'
import type { patchApiCakesCakeIdBody } from '@/types/patchApiCakesCakeIdBody.generated.ts'

type CakeId = { params: { cakeId: Path } }

export const getCakesService = (_args: { params: { flavor: Query; vegan: Query; tags: Query; limit: Query; cursor: Query } }) => task
export const postCakesService = (_args: { body: v.InferOutput<typeof cake> }) => task
export const getCakesCakeIdService = (_args: CakeId) => task
export const putCakesCakeIdService = (_args: CakeId & { body: v.InferOutput<typeof cake> }) => task
export const patchCakesCakeIdService = (_args: CakeId & { body: v.InferOutput<typeof patchApiCakesCakeIdBody> }) => task
export const deleteCakesCakeIdService = (_args: CakeId) => task
export const getCakesCakeIdPhotoService = (_args: CakeId) => task
export const putCakesCakeIdPhotoService = (_args: CakeId) => task
`

/** `@/categories/services.ts`, for Cake Shop Main. */
export const categoriesServices = `${head}
export const getCategoriesService = (_args: Record<string, never>) => task
`

/** `@/customers/services.ts`, for Cake Shop Main. */
export const customersServices = `${head}
export const getCustomersCustomerIdService = (_args: { params: { customerId: Path } }) => task
`

/** `@/orders/services.ts`, for Cake Shop Main. */
export const ordersServices = `${head}
import type { newOrder } from '@/types/newOrder.generated.ts'

export const postOrdersService = (_args: { body: v.InferOutput<typeof newOrder> }) => task
export const getOrdersOrderIdService = (_args: { params: { orderId: Path } }) => task
export const postOrdersOrderIdCancelService = (_args: { params: { orderId: Path } }) => task
`

/** `@/teams/services.ts`, for `parameterNamesDocument`. */
export const teamsServices = `${head}
export const getTeamsEnterpriseTeamService = (_args: { params: { 'enterprise-team': Path; 'actor.ip': Query; export: Query } }) => task
export const getTeamsTeamIdMembersService = (_args: { params: { team_id: Path; pageSize: Query } }) => task
`
