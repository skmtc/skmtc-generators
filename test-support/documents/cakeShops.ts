import full30 from '@skmtc/cake-shop/full/3.0' with { type: 'json' }
import full31 from '@skmtc/cake-shop/full/3.1' with { type: 'json' }
import full32 from '@skmtc/cake-shop/full/3.2' with { type: 'json' }
import main30 from '@skmtc/cake-shop/main/3.0' with { type: 'json' }
import main31 from '@skmtc/cake-shop/main/3.1' with { type: 'json' }
import main32 from '@skmtc/cake-shop/main/3.2' with { type: 'json' }
import names30 from '@skmtc/cake-shop/names/3.0' with { type: 'json' }
import names31 from '@skmtc/cake-shop/names/3.1' with { type: 'json' }
import names32 from '@skmtc/cake-shop/names/3.2' with { type: 'json' }

/** Each document of Cake Shop, by its name and its version of OpenAPI. */
export const cakeShops: Record<string, unknown> = {
  'main 3.0': main30,
  'main 3.1': main31,
  'main 3.2': main32,
  'full 3.0': full30,
  'full 3.1': full31,
  'full 3.2': full32,
  'names 3.0': names30,
  'names 3.1': names31,
  'names 3.2': names32
}
