// Calls the pet store SDK against a fake server. `checkJava` compiles it
// with the generated files and runs its `main`.

package api;

import static api.FakeServer.assertEquals;
import static api.FakeServer.assertThrows;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

final class SdkTest {
  private SdkTest() {}

  public static void main(String[] args) throws Exception {
    try (FakeServer server = new FakeServer()) {
      Api api = new Api(server.client().authToken("secret").userAgent("sdk-test").build());

      listSendsTheQueryAndTheHeader(server, api);
      listWithNullsSendsNoQuery(server, api);
      getPutsThePathParameterInThePath(server, api);
      createSendsTheBodyAsJson(server, api);
      deleteReadsNoBody(server, api);
      anInlineResponseIsARecord(server, api);
      aStatusOutside2xxIsAnApiException(server, api);
      theBuilderRefusesABaseUrlWithNoHost();
    }

    System.out.println("ok");
  }

  static void listSendsTheQueryAndTheHeader(FakeServer server, Api api) throws Exception {
    server.answer(200, "[{\"id\":1,\"name\":\"Rex\",\"status\":\"sold\",\"bornAt\":\"2024-05-01T10:00:00Z\",\"extra\":true}]");

    List<Pet> pets = api.pets().getApiPets(10L, PetStatus.SOLD, "abc");

    assertEquals("GET", server.method, "method");
    assertEquals("/v1/pets", server.path, "path");
    assertEquals("limit=10&status=sold", server.query, "query");
    assertEquals("abc", server.headers.getFirst("X-Request-Id"), "header");
    assertEquals("application/json", server.headers.getFirst("Accept"), "accept");
    assertEquals("Bearer secret", server.headers.getFirst("Authorization"), "authorization");
    assertEquals("sdk-test", server.headers.getFirst("User-Agent"), "user agent");
    assertEquals(null, server.headers.getFirst("Content-Type"), "content type");

    assertEquals(1, pets.size(), "pets");
    assertEquals("Rex", pets.get(0).name(), "name");
    assertEquals(PetStatus.SOLD, pets.get(0).status(), "status");
    assertEquals(OffsetDateTime.parse("2024-05-01T10:00:00Z"), pets.get(0).bornAt(), "bornAt");
    assertEquals(null, pets.get(0).ownerName(), "ownerName");
  }

  static void listWithNullsSendsNoQuery(FakeServer server, Api api) throws Exception {
    server.answer(200, "[]");

    List<Pet> pets = api.pets().getApiPets(null, null, null);

    assertEquals(null, server.query, "query");
    assertEquals(null, server.headers.getFirst("X-Request-Id"), "header");
    assertEquals(List.of(), pets, "pets");
  }

  static void getPutsThePathParameterInThePath(FakeServer server, Api api) throws Exception {
    server.answer(200, "{\"id\":7,\"name\":\"Rex\",\"status\":\"adopted\"}");

    Pet pet = api.pets().getApiPetsPetId(7L);

    assertEquals("/v1/pets/7", server.path, "path");
    assertEquals(7L, pet.id(), "id");
    // The enum has no constant for `adopted`.
    assertEquals(PetStatus.UNDEFINED, pet.status(), "a status that the enum does not know");
  }

  static void createSendsTheBodyAsJson(FakeServer server, Api api) throws Exception {
    server.answer(201, "{\"id\":8,\"name\":\"Tom\"}");

    Pet pet = api.pets().createApiPets(new NewPet("Tom", PetStatus.AVAILABLE, null));

    assertEquals("POST", server.method, "method");
    assertEquals("application/json", server.headers.getFirst("Content-Type"), "content type");
    assertEquals("{\"name\":\"Tom\",\"status\":\"available\"}", server.body, "body");
    assertEquals(8L, pet.id(), "id");
  }

  static void deleteReadsNoBody(FakeServer server, Api api) throws Exception {
    server.answer(204, "");

    api.pets().deleteApiPetsPetId(7L);

    assertEquals("DELETE", server.method, "method");
    assertEquals("/v1/pets/7", server.path, "path");
    assertEquals("", server.body, "body");
  }

  static void anInlineResponseIsARecord(FakeServer server, Api api) throws Exception {
    server.answer(200, "{\"total\":3,\"byStatus\":{\"sold\":1}}");

    StoreService.GetApiStoreInventoryResponse inventory = api.store().getApiStoreInventory();

    assertEquals(3L, inventory.total(), "total");
    assertEquals(Map.of("sold", 1L), inventory.byStatus(), "byStatus");
  }

  static void aStatusOutside2xxIsAnApiException(FakeServer server, Api api) throws Exception {
    server.answer(404, "{\"message\":\"no such pet\"}");

    ApiException thrown = assertThrows(ApiException.class, () -> api.pets().getApiPetsPetId(7L), "404");

    assertEquals(404, thrown.statusCode(), "status");
    assertEquals("{\"message\":\"no such pet\"}", thrown.body(), "body");
    assertEquals("application/json", thrown.headers().firstValue("Content-Type").orElse(null), "headers");
  }

  static void theBuilderRefusesABaseUrlWithNoHost() {
    assertThrows(IllegalArgumentException.class, () -> ApiClient.builder().baseUrl("api.example.com"), "no scheme");
    assertThrows(IllegalStateException.class, () -> ApiClient.builder().build(), "no base URL");
  }
}
