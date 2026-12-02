// A test file: the handler that stands in for the API. It records each
// request as one line of text, and answers with the status and the body
// that the test sets.

#nullable enable

using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace Api.Tests;

internal sealed class FakeServer : HttpMessageHandler
{
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;

    public string Body { get; set; } = "";

    /// <summary>The last request: its method, its URI, its headers other than Accept, and its body.</summary>
    public string Last { get; private set; } = "";

    public ApiClient ToClient()
    {
        return new ApiClient(new HttpClient(this) { BaseAddress = new Uri("https://api.example.com/v1/") });
    }

    public void Expect(string expected)
    {
        if (Last != expected)
        {
            throw new InvalidOperationException($"The request was:\n{Last}\nand not:\n{expected}");
        }
    }

    public static void Same<T>(T actual, T expected)
    {
        if (!Equals(actual, expected))
        {
            throw new InvalidOperationException($"The value was '{actual}' and not '{expected}'.");
        }
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var headers = request.Headers
            .Where(header => header.Key != "Accept")
            .Select(header => $" {header.Key}={string.Join("|", header.Value)}");

        // A body has a length, so it is not sent in chunks: some servers
        // and proxies refuse a request with no Content-Length.
        if (request.Content is not null && request.Content.Headers.ContentLength is null)
        {
            throw new InvalidOperationException("The body of the request has no Content-Length.");
        }

        var body = request.Content is null
            ? ""
            : $" {request.Content.Headers.ContentType} {await request.Content.ReadAsStringAsync(cancellationToken)}";

        // `AbsoluteUri` is the URI as it is sent. `ToString` reads its escapes back.
        Last = $"{request.Method} {request.RequestUri?.AbsoluteUri}{string.Concat(headers)}{body}";

        Same(request.Headers.Accept.ToString(), "application/json");

        return new HttpResponseMessage(Status)
        {
            Content = new StringContent(Body, Encoding.UTF8, "application/json"),
        };
    }
}
