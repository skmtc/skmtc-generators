// A test file: it calls the pet store SDK against a fake server.

#nullable enable

using System.Net;
using Api;
using Api.Tests;

var server = new FakeServer();
var client = server.ToClient();

// Each read of a service gives the same object.
FakeServer.Same(ReferenceEquals(client.Pets, client.Pets), true);

// Query parameters and a header. A parameter that is left out is not sent.
// .NET writes the name of a header that it knows in its own case.
server.Body = """[{"id":1,"name":"Rex","status":"sold"}]""";
var pets = await client.Pets.GetApiPetsAsync(limit: 10, status: PetStatus.Sold, xRequestId: "abc");
server.Expect("GET https://api.example.com/v1/pets?limit=10&status=sold X-Request-ID=abc");
FakeServer.Same(pets.Count, 1);
FakeServer.Same(pets[0].Status, PetStatus.Sold);

await client.Pets.GetApiPetsAsync();
server.Expect("GET https://api.example.com/v1/pets");

// A body, and a model as the response.
server.Body = """{"id":2,"name":"Tom"}""";
var created = await client.Pets.CreateApiPetsAsync(new NewPet { Name = "Tom" });
server.Expect("""POST https://api.example.com/v1/pets application/json {"name":"Tom"}""");
FakeServer.Same(created.Id, 2L);

// A path parameter.
var found = await client.Pets.GetApiPetsPetIdAsync(2);
server.Expect("GET https://api.example.com/v1/pets/2");
FakeServer.Same(found.Name, "Tom");

// A response with no body.
server.Status = HttpStatusCode.NoContent;
server.Body = "";
await client.Pets.DeleteApiPetsPetIdAsync(2);
server.Expect("DELETE https://api.example.com/v1/pets/2");

// An inline response.
server.Status = HttpStatusCode.OK;
server.Body = """{"total":3,"byStatus":{"sold":1}}""";
var inventory = await client.Store.GetApiStoreInventoryAsync();
FakeServer.Same(inventory.Total, 3L);

// A status outside 200 to 299 is an error with the status and the body.
server.Status = HttpStatusCode.NotFound;
server.Body = """{"message":"no such pet"}""";

try
{
    await client.Pets.GetApiPetsPetIdAsync(404);

    return 1;
}
catch (ApiException error)
{
    FakeServer.Same(error.StatusCode, HttpStatusCode.NotFound);
    FakeServer.Same(error.Body, """{"message":"no such pet"}""");
}

return 0;
