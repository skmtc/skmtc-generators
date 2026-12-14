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
        const error = await res.text()
        throw new Error(error)
      }

      const data = await res.json()

      return order.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };
