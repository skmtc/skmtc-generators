import {order} from '@/types/order.generated.ts'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiOrdersOrderIdArgs = {orderId: string};

export const useGetApiOrdersOrderId = ({orderId}: UseGetApiOrdersOrderIdArgs) => {      
      const result = useQuery({
        queryKey: ['orders', orderId],
        queryFn: async () => {
      return fetch(`/orders/${orderId}`, {
        method: 'GET',
        
        
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return order.parse(await res.json())
      })
    },
        placeholderData: keepPreviousData
      })

      return result
    };
