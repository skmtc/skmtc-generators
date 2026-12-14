import {cake} from '@/types/cake.generated.ts'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdArgs = {cakeId: string};

export const useGetApiCakesCakeId = ({cakeId}: UseGetApiCakesCakeIdArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      const res = await fetch(`/cakes/${cakeId}`, {
        method: 'GET'
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      const data = await res.json()

      return cake.parse(data)
    }
      })

      return result
    };
