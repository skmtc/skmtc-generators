import {order} from '@/types/order.generated.ts'
import {supabase} from '@/lib/supabase'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiOrdersOrderIdArgs = {orderId: string};

export const useGetApiOrdersOrderId = ({orderId}: UseGetApiOrdersOrderIdArgs) => {      
      const result = useQuery({
        queryKey: ['orders', orderId],
        queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`/orders/${orderId}`, {
        method: 'GET',
      })

      if (error) {
        throw error
      }

      return order.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };
