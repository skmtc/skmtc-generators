const text = { type: 'string' }

/** An object with these properties, in this order. */
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
})

/**
 * Objects where the Python name of one property is the key of another
 * one. Each pair has both orders of its properties: the name of a
 * property must not depend on the order of the document.
 */
export const names = {
  openapi: '3.0.3',
  info: { title: 'Field names', version: '1.0.0' },
  paths: {},
  components: {
    schemas: {
      // `@id` gives the name `id`, which is the key of the other property.
      LdFirst: object({ '@id': text, id: text }),
      LdSecond: object({ id: text, '@id': text }),
      // `userId` gives `user_id`, the key of a property of another type.
      UserFirst: object({ userId: text, user_id: { type: 'integer' } }),
      UserSecond: object({ user_id: { type: 'integer' }, userId: text }),
      // `date` is a reserved name, so it gives `date_`.
      DayFirst: object({ date: { type: 'string', format: 'date' }, date_: text }),
      DaySecond: object({ date_: text, date: { type: 'string', format: 'date' } }),
      // `model_x` is a name that pydantic keeps, so it gives `model_x_`.
      ModelFirst: object({ model_x: text, model_x_: { type: 'integer' } }),
      ModelSecond: object({ model_x_: { type: 'integer' }, model_x: text }),
      // Three keys that give one name.
      Three: object({ 'user-id': text, userId: { type: 'integer' }, user_id: { type: 'boolean' } }),
      // The number that a second name gets is a key too.
      Numbered: object({ '@id': text, id: text, id_2: { type: 'integer' } }),
      // An empty key gives `field_`, which is a key that is not its own
      // name here: `field_` gives `field`.
      Odd: object({ '': text, field_: { type: 'integer' } }),
      // A nested model, and a list of one.
      Parent: object({
        child: { $ref: '#/components/schemas/LdFirst' },
        children: { type: 'array', items: { $ref: '#/components/schemas/UserFirst' } },
      }),
      // No clash: the names of 0.3.0 stay.
      Plain: object({ shipTo: text, '+1': text, '-1': text, id: text }),
    },
  },
}
