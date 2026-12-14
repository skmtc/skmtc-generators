import {customer} from '@/types/customer.generated.ts'
import {supabase} from '@/lib/supabase'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCustomersCustomerIdArgs = {customerId: string};

export const useGetApiCustomersCustomerId = ({customerId}: UseGetApiCustomersCustomerIdArgs) => {
      const result = useQuery({
        queryKey: ['customers', customerId],
        queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`/customers/${customerId}`, {
        method: 'GET'
      })

      if (error) {
        throw error
      }

      return customer.parse(data)
    }
      })

      return result
    };
