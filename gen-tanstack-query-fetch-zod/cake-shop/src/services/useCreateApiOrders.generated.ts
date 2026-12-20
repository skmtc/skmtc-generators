import type {NewOrder} from '@/types/newOrder.generated.ts'
import {order, type Order} from '@/types/order.generated.ts'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseCreateApiOrdersArgs = {session?: string | undefined, body: NewOrder};

export const useCreateApiOrders = (args: UseMutationOptions<Order,Error,UseCreateApiOrdersArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({session, body}: UseCreateApiOrdersArgs) => {
      return fetch(`/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return order.parse(await res.json())
      })
    },
        onSuccess: (...successArgs) => {
          // Invalidate and refetch
          void queryClient.invalidateQueries({ queryKey: ['orders'] })

           onSuccess?.(...successArgs)
        },
        ...rest
      })
    };
