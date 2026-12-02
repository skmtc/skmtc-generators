// Hand-written: the test of the codecs that gen-scala-circe writes for the
// fixture. `scala-cli run` runs it, and a failed `assert` fails the check.

package orders

import io.circe.parser.decode
import io.circe.syntax.*

@main def run(): Unit =
  val text =
    """{"id":"o1","status":"shipped","items":[{"sku":"a","quantity":2}],"gift":{"wrap":true}}"""

  val order = decode[Order](text)

  assert(order.map(_.status) == Right(OrderStatus.Shipped), order)
  assert(order.map(_.gift) == Right(Some(Order.Gift(true))), order)
  assert(order.map(_.notes) == Right(None), order)

  // A field that is not required and has no value is left out.
  assert(order.map(_.asJson.noSpaces) == Right(text), order.map(_.asJson.noSpaces))

  // A required field that can be null is written as null, and read from null.
  val address = Address(line1 = "1 Main St", line2 = None, city = "Leeds")
  val addressText = """{"line1":"1 Main St","line2":null,"city":"Leeds"}"""

  assert(address.asJson.noSpaces == addressText, address.asJson.noSpaces)
  assert(decode[Address](addressText) == Right(address))

  // A value that the enum does not have fails, and the message names it.
  assert(decode[OrderStatus]("\"lost\"").left.map(_.getMessage).left.exists(_.contains("lost")))

  // A model of a cycle reads itself.
  val category = decode[Category]("""{"name":"a","children":[{"name":"b"}]}""")

  assert(category == Right(Category("a", Some(List(Category("b"))))), category)
