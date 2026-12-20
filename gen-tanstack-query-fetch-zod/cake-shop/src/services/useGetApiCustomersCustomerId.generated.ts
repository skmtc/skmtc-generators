import {customer} from '@/types/customer.generated.ts'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCustomersCustomerIdArgs = {customerId: string};

export const useGetApiCustomersCustomerId = ({customerId}: UseGetApiCustomersCustomerIdArgs) => {
      const result = useQuery({
        queryKey: ['customers', customerId],
        queryFn: async () => {
      return fetch(`/customers/${customerId}`, {
        method: 'GET',
        
        
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return customer.parse(await res.json())
      })
    }
      })

      return result
    };
