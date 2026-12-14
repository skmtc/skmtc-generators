import type {NewOrder} from '@/types/newOrder.generated.ts'
import {order, type Order} from '@/types/order.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseCreateApiOrdersArgs = {session?: string | undefined, body: NewOrder};

export const useCreateApiOrders = (args: UseMutationOptions<Order,Error,UseCreateApiOrdersArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({session, body}: UseCreateApiOrdersArgs) => {
      const res = await fetch(`/orders`, {
        method: 'POST',
        body: JSON.stringify(body),
      })

      const data = await res.json()

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      return order.parse(data)
    },
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: ['orders']})

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    };
