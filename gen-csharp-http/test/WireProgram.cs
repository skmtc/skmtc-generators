// A test file: it calls the wire SDK against a fake server, and reads the
// form of each value in the request.

#nullable enable

using System;
using Api;
using Api.Tests;

var server = new FakeServer();
var client = server.ToClient();

// A required parameter comes before each one that can be absent. A date,
// an enum, a number and an array each have their form in the path, the
// query and a header. A name that C# cannot take is changed.
server.Body = """[{"name":"a","kind":"sold-out"}]""";
var things = await client.Things.GetApiThingsAtIdsAsync(
    new DateTimeOffset(2024, 5, 1, 10, 0, 0, TimeSpan.Zero),
    [1, 2],
    ["a b", "c&d"],
    kind: ThingKind.InStock,
    since: new DateOnly(2024, 5, 1),
    @class: "x/y",
    ratio: 1000000,
    active: false,
    xTrace: ["t1", "t2"],
    xTrace2: "t3",
    request2: "r");
server.Expect(
    "GET https://api.example.com/v1/things/2024-05-01T10%3A00%3A00%2B00%3A00/1%2C2"
    + "?kind=in_stock&tags=a%20b&tags=c%26d&since=2024-05-01&class=x%2Fy&ratio=1000000&active=false"
    + " X-Trace=t1,t2 x_trace=t3 request=r");
FakeServer.Same(things[0].Kind, ThingKind.SoldOut);

// A body that can be absent is not sent when it is null.
server.Status = System.Net.HttpStatusCode.NoContent;
await client.Things.PatchApiThingsIdAsync("7");
server.Expect("PATCH https://api.example.com/v1/things/7");

// A body of another JSON media type names its type.
await client.Things.PatchApiThingsIdAsync("7", new Thing { Name = "n" });
server.Expect("""PATCH https://api.example.com/v1/things/7 application/merge-patch+json {"name":"n"}""");

// A JSON media type with a parameter is sent as the document writes it.
await client.Things.CreateApiThingsAsync(new Thing { Name = "n" });
server.Expect("""POST https://api.example.com/v1/things application/json; charset=utf-8 {"name":"n"}""");

// A required body that is a list, and a response that is a dictionary.
server.Status = System.Net.HttpStatusCode.OK;
server.Body = """{"a":1}""";
var counts = await client.Things.UpdateApiThingsIdAsync("7", ["x"], dryRun: true);
server.Expect("""PUT https://api.example.com/v1/things/7?dry-run=true application/json ["x"]""");
FakeServer.Same(counts["a"], 1L);

// A response that is a number.
server.Body = "42";
FakeServer.Same(await client.Things.GetApiThingsCountAsync(), 42L);

// A response with no value, where the method gives one, is never `null`.
server.Body = "null";

try
{
    await client.Things.UpdateApiThingsIdAsync("7", ["x"]);

    return 1;
}
catch (InvalidOperationException)
{
}

// For a value type, `System.Text.Json` refuses the `null` itself.
try
{
    await client.Things.GetApiThingsCountAsync();

    return 1;
}
catch (System.Text.Json.JsonException)
{
}

server.Status = System.Net.HttpStatusCode.NoContent;
server.Body = "";

try
{
    await client.Things.GetApiThingsCountAsync();

    return 1;
}
catch (InvalidOperationException)
{
}

// A tag of two words, and a response with no body.
server.Status = System.Net.HttpStatusCode.NoContent;
await client.ServiceStatus.GetApiStatusAsync();
server.Expect("GET https://api.example.com/v1/status");

// A path parameter that a server could read as another path sends nothing.
try
{
    await client.Things.PatchApiThingsIdAsync("..");

    return 1;
}
catch (ArgumentException)
{
}

return 0;
