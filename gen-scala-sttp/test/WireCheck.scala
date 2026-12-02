// Hand-written: the test of the SDK that gen-scala-sttp writes for the wire
// document. `scala-cli run` runs it, and a failed `assert` fails the check.

package api

import io.circe.Json
import java.time.OffsetDateTime
import sttp.client4.*
import sttp.model.*

@main def run(): Unit =
  val client = Client(uri"https://example.com/v1/")
  val at = OffsetDateTime.parse("2026-01-02T03:04:05Z")

  def text(request: GenericRequest[?, ?]): String =
    request.body match
      case StringBody(text, _, _) => text
      case _                      => ""

  val events = client.things.getApiEventsAtIdsRef(
    at = at,
    ids = List("a", "b/c"),
    ref = Json.fromString("x y"),
    kind = Kind.Big,
    since = Some(at),
    created = Some(Json.fromInt(5)),
    tags = Some(List("red", "blue")),
    ratio = Some(1e21),
    body2 = Some("b"),
    client2 = Some("c"),
    `type` = Some("t"),
    xSince = Some(at),
    xNames = Some(List("n", "m"))
  )

  // A time is RFC 3339, a list in a path has commas, and each value is escaped.
  assert(events.uri.path == List("v1", "events", "2026-01-02T03:04:05Z", "a,b/c", "x y"), events.uri.path)
  assert(events.uri.toString.contains("/a,b%2Fc/x%20y?"), events.uri)

  // An enum is its value, a union is its JSON with no quotes, each item of
  // a list is a parameter of its own, and a number has no exponent.
  assert(
    events.uri.paramsSeq == List(
      "kind" -> "big",
      "since" -> "2026-01-02T03:04:05Z",
      "created" -> "5",
      "tags" -> "red",
      "tags" -> "blue",
      "ratio" -> "1000000000000000000000",
      "body" -> "b",
      "client" -> "c",
      "type" -> "t"
    ),
    events.uri.paramsSeq
  )

  // A list in a header has commas.
  assert(events.header("X-Since").contains("2026-01-02T03:04:05Z"))
  assert(events.header("X-Names").contains("n,m"))

  // A query parameter with the name of the path parameter.
  val patch = client.things.patchApiThingsId("7", Thing("pen"), id2 = Some("8"))

  assert(patch.uri.toString == "https://example.com/v1/things/7?id=8", patch.uri)

  // A body of another JSON media type is sent with that type.
  assert(text(patch) == """{"name":"pen"}""", text(patch))
  assert(patch.header("Content-Type").contains("application/merge-patch+json"), patch.headers)

  // A body that is None is not sent, and has no Content-Type.
  assert(client.things.patchApiPatches().body == NoBody)
  assert(client.things.patchApiPatches().header("Content-Type").isEmpty)
  assert(text(client.things.patchApiPatches(Some(Thing("pen")))) == """{"name":"pen"}""")

  // A path parameter that a server reads as another path is refused.
  val refused =
    try
      client.things.patchApiThingsId("..", Thing("pen"))
      false
    catch case _: IllegalArgumentException => true

  assert(refused)

  // A tag with the name of a member of the client.
  assert(client.requestApi.getApiRequests().uri.toString == "https://example.com/v1/requests")
