// Hand-written: the test of the SDK that gen-scala-sttp writes for the pet
// store. `scala-cli run` runs it against a backend that sends nothing, and
// a failed `assert` fails the check.

package api

import sttp.client4.*
import sttp.client4.testing.*
import sttp.model.*

@main def run(): Unit =
  var sent = List.empty[GenericRequest[?, ?]]

  val backend = SyncBackendStub.whenAnyRequest.thenRespondF: request =>
    sent = request :: sent

    request.uri.path match
      case List("v1", "pets") if request.method == Method.GET =>
        ResponseStub.adjust("""[{"id":1,"name":"Rex"}]""")
      case List("v1", "pets", "9") => ResponseStub.adjust("no such pet", StatusCode.NotFound)
      case List("v1", "pets", "8") => ResponseStub.adjust("""{"id":"eight"}""")
      case List("v1", "pets", _) if request.method == Method.DELETE =>
        ResponseStub.adjust("", StatusCode.NoContent)
      case List("v1", "store", "inventory") =>
        ResponseStub.adjust("""{"total":3,"byStatus":{"sold":1}}""")
      case _ => ResponseStub.adjust("""{"id":7,"name":"Rex","status":"sold"}""")

  def text(request: GenericRequest[?, ?]): String =
    request.body match
      case StringBody(text, _, _) => text
      case _                      => ""

  val client = Client(uri"https://example.com/v1", List(Header.authorization("Bearer", "token")))

  // A method gives a request, and sends nothing.
  val request = client.pets.getApiPets(limit = Some(2), status = Some(PetStatus.Sold), xRequestId = Some("r1"))

  assert(sent.isEmpty)
  assert(request.method == Method.GET)
  assert(request.uri.toString == "https://example.com/v1/pets?limit=2&status=sold", request.uri)
  assert(request.header("X-Request-Id").contains("r1"))
  assert(request.header("Authorization").contains("Bearer token"))

  assert(request.send(backend).body == Right(List(Pet(1, "Rex"))))

  // A parameter that is None is left out.
  assert(client.pets.getApiPets().uri.toString == "https://example.com/v1/pets")
  assert(client.pets.getApiPets().header("X-Request-Id").isEmpty)

  // The response is read into the model.
  assert(client.pets.getApiPetsPetId(7).send(backend).body == Right(Pet(7, "Rex", Some(PetStatus.Sold))))
  assert(sent.head.uri.toString == "https://example.com/v1/pets/7", sent.head.uri)

  // A status that is not a success is an error with the status and the body.
  assert(
    client.pets.getApiPetsPetId(9).send(backend).body == Left(ApiError.Status(StatusCode.NotFound, "no such pet"))
  )

  // The example of the README: a status is matched by its code.
  val found = client.pets.getApiPetsPetId(9).send(backend).body match
    case Right(_)                                      => "pet"
    case Left(ApiError.Status(StatusCode.NotFound, _)) => "not found"
    case Left(ApiError.Status(_, _))                   => "status"
    case Left(ApiError.Decoding(_, _))                 => "decoding"

  assert(found == "not found", found)

  // A body that is not the JSON of the model is an error with the body.
  client.pets.getApiPetsPetId(8).send(backend).body match
    case Left(ApiError.Decoding(body, _)) => assert(body == """{"id":"eight"}""")
    case other                            => assert(false, other)

  // The body is sent as JSON.
  assert(client.pets.createApiPets(NewPet("Rex")).send(backend).body.map(_.id) == Right(7L))
  assert(sent.head.method == Method.POST)
  assert(text(sent.head) == """{"name":"Rex"}""", text(sent.head))
  assert(sent.head.header("Content-Type").contains("application/json"), sent.head.headers)

  // A response with no body gives no value.
  assert(client.pets.deleteApiPetsPetId(7).send(backend).body == Right(()))
  assert(sent.head.method == Method.DELETE)

  // An inline response is a model of its own.
  assert(
    client.store.getApiStoreInventory().send(backend).body ==
      Right(GetApiStoreInventoryResponse(3, Some(Map("sold" -> 1L))))
  )

  // A `{name}` of the path with no parameter has no value, so the method throws.
  val missing = scala.util.Try(client.request(Method.GET, "/pets/{petId}").asUnit)
  assert(missing.failed.toOption.exists(_.isInstanceOf[NoSuchElementException]), missing)
