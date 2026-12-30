import type { ShippingPropertiesAddress } from "@/types/shippingPropertiesAddress.generated.ts";

export type Shipping = { address: ShippingPropertiesAddress; courier?: string | undefined };
