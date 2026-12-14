import type {Cake} from '@/types/cake.generated.ts'
import {DataTableColumnHeader} from '@/components/data-table/data-table-column-header'
import {useGetApiCakes} from '@/services/useGetApiCakes.generated.ts'
import {DataTable} from '@/components/data-table/data-table.tsx'

const columns = [];

export const CakesTable = () => {
  const { data } = useGetApiCakes({})

  console.log("useGetApiCakes", data)

  return (
  <div className="flex flex-col gap-4 p-4 w-full">
    
      
      
    
    <DataTable
      columns={columns}
      data={data?.items ?? []}
    />
  </div>
  )
};
