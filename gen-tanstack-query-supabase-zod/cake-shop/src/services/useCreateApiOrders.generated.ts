import type {NewOrder} from '@/types/newOrder.generated.ts'
import {order, type Order} from '@/types/order.generated.ts'
import {supabase} from '@/lib/supabase'
import {useMutation, useQueryClient, UseMutationOptions} from '@tanstack/react-query'

export type UseCreateApiOrdersArgs = {session?: string | undefined, body: NewOrder};

export const useCreateApiOrders = (args: UseMutationOptions<Order,Error,UseCreateApiOrdersArgs,unknown> = {}) => {
      const queryClient = useQueryClient()
      
      const { onSuccess, ...rest } = args

      return useMutation({
        mutationFn: async ({session, body}: UseCreateApiOrdersArgs) => {      
      const { data, error } = await supabase.functions.invoke(`/orders`, {
        method: 'POST',
        body,
      })

      if (error) {
        throw error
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
