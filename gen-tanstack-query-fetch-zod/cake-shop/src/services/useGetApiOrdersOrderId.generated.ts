import {order} from '@/types/order.generated.ts'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiOrdersOrderIdArgs = {orderId: string};

export const useGetApiOrdersOrderId = ({orderId}: UseGetApiOrdersOrderIdArgs) => {      
      const result = useQuery({
        queryKey: ['orders', orderId],
        queryFn: async () => {
      const res = await fetch(`/orders/${orderId}`, {
        method: 'GET',
      })

      if (!res.ok) {
        throw new Error(await res.text())
      }

      return order.parse(await res.json())
    },
        placeholderData: keepPreviousData
      })

      return result
    };
