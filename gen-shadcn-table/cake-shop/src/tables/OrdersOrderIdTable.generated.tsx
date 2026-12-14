import type {OrderItem} from '@/types/orderItem.generated.ts'
import {DataTableColumnHeader} from '@/components/data-table/data-table-column-header'
import {useGetApiOrdersOrderId} from '@/services/useGetApiOrdersOrderId.generated.ts'
import {DataTable} from '@/components/data-table/data-table.tsx'

const columns = [];

export type OrdersOrderIdTablePathParams = {orderId: string};

export const OrdersOrderIdTable = ({orderId}:OrdersOrderIdTablePathParams) => {
  const { data } = useGetApiOrdersOrderId({orderId})

  console.log("useGetApiOrdersOrderId", data)

  return (
  <div className="flex flex-col gap-4 p-4 w-full">
    
      
      
    
    <DataTable
      columns={columns}
      data={data?.items ?? []}
    />
  </div>
  )
};
