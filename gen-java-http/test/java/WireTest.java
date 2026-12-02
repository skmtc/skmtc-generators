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

final class WireTest {
  private static final OffsetDateTime AT = OffsetDateTime.parse("2024-05-01T10:00:00Z");

  private WireTest() {}

  public static void main(String[] args) throws IOException {
    try (FakeServer server = new FakeServer()) {
      Api api = new Api(server.client().header("Accept", "application/vnd.api+json").build());

      aPathParameterCannotLeaveItsPath(server, api);
      eachValueHasItsWireText(server, api);
      anOptionThatIsNotSetIsNotSent(server, api);
      aBodyOfAnotherJsonTypeNamesItsType(server, api);
      aRequiredBodyThatIsNullIsSentAsNull(server, api);
      aBodyThatIsNotSentHasNoContentType(server, api);
      aLargeNumberHasNoExponent(server, api);
      aPathParameterNamedAsANameOfTheMethodGetsANumber(server, api);
      eachTagHasItsService(server, api);
    }

    System.out.println("ok");
  }

  static void aPathParameterCannotLeaveItsPath(FakeServer server, Api api) {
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

  static void eachValueHasItsWireText(FakeServer server, Api api) {
    server.answer(200, "\"2024-05-01T10:00:00Z\"");

    OffsetDateTime result = api.things().getApiEventsAtIdsRef(
        AT,
        List.of("a", "b"),
        new TextNode("x y"),
        new GetApiEventsAtIdsRefOptions(AT, new IntNode(5), List.of("a", "b&c"), AT, "Rex"));

    assertEquals("/v1/events/2024-05-01T10%3A00%3A00Z/a%2Cb/x%20y", server.path, "path");
    assertEquals("since=2024-05-01T10%3A00%3A00Z&created=5&tags=a&tags=b%26c", server.query, "query");
    assertEquals("2024-05-01T10:00:00Z", server.headers.getFirst("X-Since"), "X-Since");
    assertEquals("Rex", server.headers.getFirst("X-Name"), "X-Name");
    assertEquals("application/vnd.api+json", server.headers.getFirst("Accept"), "accept");
    assertEquals(AT, result, "result");
  }

  static void anOptionThatIsNotSetIsNotSent(FakeServer server, Api api) {
    server.answer(200, "");

    OffsetDateTime result = api.things().getApiEventsAtIdsRef(
        AT,
        List.of("a"),
        new IntNode(1),
        new GetApiEventsAtIdsRefOptions(null, null, null, null, null));

    assertEquals("/v1/events/2024-05-01T10%3A00%3A00Z/a/1", server.path, "path");
    assertEquals(null, server.query, "query");
    assertEquals(null, server.headers.getFirst("X-Since"), "X-Since");
    assertEquals(null, result, "a response with no body");
  }

  static void aBodyOfAnotherJsonTypeNamesItsType(FakeServer server, Api api) {
    server.answer(204, "");

    api.things().patchApiThingsId("7", new Thing("Rex", null));

    assertEquals("PATCH", server.method, "method");
    assertEquals("application/merge-patch+json", server.headers.getFirst("Content-Type"), "content type");
    assertEquals("{\"name\":\"Rex\",\"deletedAt\":null}", server.body, "body");
  }

  static void aRequiredBodyThatIsNullIsSentAsNull(FakeServer server, Api api) {
    server.answer(204, "");

    api.things().updateApiPatches(null);

    assertEquals("null", server.body, "body");
    assertEquals("application/json", server.headers.getFirst("Content-Type"), "content type");

    api.things().createApiBulk(List.of());

    assertEquals("[]", server.body, "an empty list");
  }

  static void aBodyThatIsNotSentHasNoContentType(FakeServer server, Api api) {
    server.answer(204, "");

    api.things().patchApiPatches(null);

    assertEquals("", server.body, "body");
    assertEquals(null, server.headers.getFirst("Content-Type"), "content type");

    api.things().updateApiBulk(List.of("a"));

    assertEquals("[\"a\"]", server.body, "a body that is sent");
    assertEquals("application/json", server.headers.getFirst("Content-Type"), "content type");
  }

  static void aLargeNumberHasNoExponent(FakeServer server, Api api) {
    server.answer(204, "");

    api.things().getApiNumN(1e7, new GetApiNumNOptions(1e21));

    assertEquals("/v1/num/10000000", server.path, "path");
    assertEquals("since=1000000000000000000000", server.query, "query");

    api.things().getApiNumN(2.5, new GetApiNumNOptions(null));

    assertEquals("/v1/num/2.5", server.path, "a fraction");
  }

  static void aPathParameterNamedAsANameOfTheMethodGetsANumber(FakeServer server, Api api) {
    server.answer(200, "\"done\"");

    assertEquals(new TextNode("done"), api.things().getApiConvertRequest("x"), "result");
    assertEquals("/v1/convert/x", server.path, "path");
  }

  static void eachTagHasItsService(FakeServer server, Api api) {
    server.answer(200, "{\"total\":2}");

    assertEquals(2L, api.things().getApiA().total(), "things");
    assertEquals(2L, api.services().getApiB().total(), "services");
  }
}
