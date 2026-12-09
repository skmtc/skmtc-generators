// Calls the wire SDK against a fake server: each value in its text on the
// wire. `checkJava` compiles it with the generated files and runs its
// `main`.

package api;

import static api.FakeServer.assertEquals;
import static api.FakeServer.assertThrows;

import com.fasterxml.jackson.databind.node.IntNode;
import com.fasterxml.jackson.databind.node.TextNode;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

final class WireTest {
  private static final OffsetDateTime AT = OffsetDateTime.parse("2024-05-01T10:00:00Z");

  private WireTest() {}

  public static void main(String[] args) throws Exception {
    try (FakeServer server = new FakeServer()) {
      Api api = new Api(server.client().header("Accept", "application/vnd.api+json").build());

      aPathParameterCannotLeaveItsPath(server, api);
      eachValueHasItsWireText(server, api);
      aParameterThatIsNullIsNotSent(server, api);
      aBodyOfAnotherJsonTypeNamesItsType(server, api);
      aRequiredBodyThatIsNullIsSentAsNull(server, api);
      aBodyThatIsNotSentHasNoContentType(server, api);
      aLargeNumberHasNoExponent(server, api);
      aPathParameterNamedAsANameOfTheMethodGetsANumber(server, api);
      eachTagHasItsService(server, api);
      anObjectIsSentInTheDefaultStyleOfItsPlace(server, api);
      aDateTimeKeepsItsOffset(server, api);
      aSealedUnionIsWrittenAndReadByItsDiscriminator(server, api);
    }

    System.out.println("ok");
  }

  static void aPathParameterCannotLeaveItsPath(FakeServer server, Api api) throws Exception {
    server.method = null;

    for (String id : List.of("", ".", "..")) {
      assertThrows(IllegalArgumentException.class, () -> api.things().deleteApiThingsId(id), "id " + id);
    }

    assertThrows(IllegalArgumentException.class, () -> api.things().deleteApiThingsId(null), "null id");
    assertEquals(null, server.method, "no request is sent");

    server.answer(204, "");
    api.things().deleteApiThingsId("a/b c?d");

    assertEquals("/v1/things/a%2Fb%20c%3Fd", server.path, "an escaped path");
  }

  static void eachValueHasItsWireText(FakeServer server, Api api) throws Exception {
    server.answer(200, "\"2024-05-01T10:00:00Z\"");

    OffsetDateTime result = api.things().getApiEventsAtIdsRef(
        AT,
        List.of("a", "b"),
        new GetApiEventsAtIdsRefRefParam(new TextNode("x y")),
        AT,
        new GetApiEventsAtIdsRefCreatedParam(new IntNode(5)),
        List.of("a", "b&c"),
        AT,
        "Rex");

    assertEquals("/v1/events/2024-05-01T10%3A00%3A00Z/a%2Cb/x%20y", server.path, "path");
    assertEquals("since=2024-05-01T10%3A00%3A00Z&created=5&tags=a&tags=b%26c", server.query, "query");
    assertEquals("2024-05-01T10:00:00Z", server.headers.getFirst("X-Since"), "X-Since");
    assertEquals("Rex", server.headers.getFirst("X-Name"), "X-Name");
    assertEquals("application/vnd.api+json", server.headers.getFirst("Accept"), "accept");
    assertEquals(AT, result, "result");
  }

  static void aParameterThatIsNullIsNotSent(FakeServer server, Api api) throws Exception {
    server.answer(200, "");

    OffsetDateTime result = api.things().getApiEventsAtIdsRef(
        AT,
        List.of("a"),
        new GetApiEventsAtIdsRefRefParam(new IntNode(1)),
        null,
        null,
        null,
        null,
        null);

    assertEquals("/v1/events/2024-05-01T10%3A00%3A00Z/a/1", server.path, "path");
    assertEquals(null, server.query, "query");
    assertEquals(null, server.headers.getFirst("X-Since"), "X-Since");
    assertEquals(null, result, "a response with no body");
  }

  static void aBodyOfAnotherJsonTypeNamesItsType(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.things().patchApiThingsId("7", new Thing("Rex", null));

    assertEquals("PATCH", server.method, "method");
    assertEquals("application/merge-patch+json", server.headers.getFirst("Content-Type"), "content type");
    // A component that is `null` is left out of the body. A component that
    // is required and nullable is written.
    assertEquals("{\"name\":\"Rex\",\"deletedAt\":null}", server.body, "body");
  }

  static void aRequiredBodyThatIsNullIsSentAsNull(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.things().updateApiPatches(null);

    assertEquals("null", server.body, "body");
    assertEquals("application/json", server.headers.getFirst("Content-Type"), "content type");

    api.things().createApiBulk(List.of());

    assertEquals("[]", server.body, "an empty list");
  }

  static void aBodyThatIsNotSentHasNoContentType(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.things().patchApiPatches(null);

    assertEquals("", server.body, "body");
    assertEquals(null, server.headers.getFirst("Content-Type"), "content type");

    api.things().updateApiBulk(List.of("a"));

    assertEquals("[\"a\"]", server.body, "a body that is sent");
    assertEquals("application/json", server.headers.getFirst("Content-Type"), "content type");
  }

  static void aLargeNumberHasNoExponent(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.things().getApiNumN(1e7, 1e21);

    assertEquals("/v1/num/10000000", server.path, "path");
    assertEquals("since=1000000000000000000000", server.query, "query");

    api.things().getApiNumN(2.5, null);

    assertEquals("/v1/num/2.5", server.path, "a fraction");
  }

  static void aPathParameterNamedAsANameOfTheMethodGetsANumber(FakeServer server, Api api) throws Exception {
    server.answer(200, "\"done\"");

    assertEquals(new TextNode("done"), api.things().getApiConvertRequest("x").value(), "result");
    assertEquals("/v1/convert/x", server.path, "path");
  }

  static void eachTagHasItsService(FakeServer server, Api api) throws Exception {
    server.answer(200, "{\"total\":2}");

    assertEquals(2L, api.things().getApiA().total(), "things");
    assertEquals(2L, api.services().getApiB().total(), "services");
  }

  static void anObjectIsSentInTheDefaultStyleOfItsPlace(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.things().getApiSearch(new GetApiSearchFilterParam("a b", 5L));

    assertEquals("name=a%20b&limit=5", server.query, "an object in the query");

    api.things().getApiSearch(new GetApiSearchFilterParam(null, null));

    assertEquals(null, server.query, "an object with no value");

    api.things().getApiObjects(new GetApiObjectsXObjParam("Rex"));

    assertEquals("name,Rex", server.headers.getFirst("X-Obj"), "an object in a header");
  }

  static void aDateTimeKeepsItsOffset(FakeServer server, Api api) throws Exception {
    server.answer(200, "\"2024-05-01T12:00:00+02:00\"");

    OffsetDateTime result = api.things().getApiEventsAtIdsRef(AT, List.of("a"), new GetApiEventsAtIdsRefRefParam(new IntNode(1)), null, null, null, null, null);

    assertEquals(OffsetDateTime.parse("2024-05-01T12:00:00+02:00"), result, "the date-time");
    assertEquals("+02:00", result.getOffset().getId(), "the offset");
  }

  static void aSealedUnionIsWrittenAndReadByItsDiscriminator(FakeServer server, Api api) throws Exception {
    server.answer(200, "{\"shape\":{\"type\":\"square\",\"side\":3},\"width\":3,\"depth\":4}");

    Box box = api.things().createApiShapes(new Circle(2L));

    assertEquals("{\"type\":\"circle\",\"radius\":2}", server.body, "the body");
    assertEquals(new Square(3L), box.shape(), "the member of the response");
    assertEquals(Map.of("width", 3L, "depth", 4L), box.additionalProperties(), "the other properties");

    // A value of the discriminator that the SDK does not know.
    server.answer(200, "{\"shape\":{\"type\":\"star\",\"points\":5}}");

    Shape shape = api.things().createApiShapes(new Square(1L)).shape();

    assertEquals(new Shape.Unknown(), shape, "a member that the API added later");
  }
}
