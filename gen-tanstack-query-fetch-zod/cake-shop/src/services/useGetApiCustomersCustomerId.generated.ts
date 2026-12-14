import {customer} from '@/types/customer.generated.ts'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCustomersCustomerIdArgs = {customerId: string};

export const useGetApiCustomersCustomerId = ({customerId}: UseGetApiCustomersCustomerIdArgs) => {
      const result = useQuery({
        queryKey: ['customers', customerId],
        queryFn: async () => {
      const res = await fetch(`/customers/${customerId}`, {
        method: 'GET'
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      const data = await res.json()

      return customer.parse(data)
    }
      })

      return result
    };
