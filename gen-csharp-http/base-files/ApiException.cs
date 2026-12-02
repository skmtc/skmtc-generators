// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the namespace to the one of that folder.

#nullable enable

using System;
using System.Net;
using System.Net.Http.Headers;

namespace Api;

/// <summary>
/// A response with a status outside 200 to 299.
/// </summary>
public sealed class ApiException : Exception
{
    /// <summary>
    /// Makes the error of a response.
    /// </summary>
    public ApiException(HttpStatusCode statusCode, string body, HttpResponseHeaders headers)
        : base($"The API answered with the status {(int)statusCode} ({statusCode}).")
    {
        StatusCode = statusCode;
        Body = body;
        Headers = headers;
    }

    /// <summary>
    /// The status of the response.
    /// </summary>
    public HttpStatusCode StatusCode { get; }

    /// <summary>
    /// The body of the response, as the API sent it.
    /// </summary>
    public string Body { get; }

    /// <summary>
    /// The headers of the response.
    /// </summary>
    public HttpResponseHeaders Headers { get; }
}
