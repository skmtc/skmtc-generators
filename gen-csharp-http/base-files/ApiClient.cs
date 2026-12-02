// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the namespace to the one of that folder.

#nullable enable

using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Api;

/// <summary>
/// The client of the API. It sends each request with the
/// <see cref="HttpClient"/> that it is made with.
/// </summary>
/// <remarks>
/// <para>
/// Set <see cref="HttpClient.BaseAddress"/> to the URL of the API, with a
/// slash at its end: <c>https://api.example.com/v1/</c>. Each path is
/// relative to it.
/// </para>
/// <para>
/// Authentication, a timeout and a proxy are settings of the
/// <see cref="HttpClient"/>. A client is safe for use by many threads when
/// its <see cref="HttpClient"/> is.
/// </para>
/// <para>
/// The class is partial. A generated file adds one property for each
/// service: <c>client.Pets</c>.
/// </para>
/// </remarks>
public sealed partial class ApiClient
{
    private static readonly MediaTypeWithQualityHeaderValue Json = new("application/json");

    private readonly HttpClient _httpClient;
    private readonly JsonSerializerOptions _jsonOptions;

    /// <summary>
    /// Makes a client.
    /// </summary>
    /// <param name="httpClient">The client that sends each request. It has the base address of the API.</param>
    /// <param name="jsonOptions">How a body is written and read. The default is <see cref="JsonSerializerOptions.Default"/>.</param>
    public ApiClient(HttpClient httpClient, JsonSerializerOptions? jsonOptions = null)
    {
        ArgumentNullException.ThrowIfNull(httpClient);

        _httpClient = httpClient;
        _jsonOptions = jsonOptions ?? JsonSerializerOptions.Default;
    }

    /// <summary>
    /// Sends a request, and reads the JSON of the response.
    /// </summary>
    /// <returns>The value of the response. A response with the status 204 gives the default value of <typeparamref name="T"/>.</returns>
    /// <exception cref="ApiException">The status of the response is outside 200 to 299.</exception>
    public async Task<T> SendAsync<T>(ApiRequest request, CancellationToken cancellationToken = default)
    {
        using var response = await SendCoreAsync(request, cancellationToken).ConfigureAwait(false);

        if (response.StatusCode == HttpStatusCode.NoContent)
        {
            return default!;
        }

        var value = await response.Content
            .ReadFromJsonAsync<T>(_jsonOptions, cancellationToken)
            .ConfigureAwait(false);

        return value!;
    }

    /// <summary>
    /// Sends a request whose response has no body to read.
    /// </summary>
    /// <exception cref="ApiException">The status of the response is outside 200 to 299.</exception>
    public async Task SendAsync(ApiRequest request, CancellationToken cancellationToken = default)
    {
        using var response = await SendCoreAsync(request, cancellationToken).ConfigureAwait(false);
    }

    private async Task<HttpResponseMessage> SendCoreAsync(ApiRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        using var message = request.ToMessage(_jsonOptions);

        if (message.Headers.Accept.Count == 0)
        {
            message.Headers.Accept.Add(Json);
        }

        var response = await _httpClient
            .SendAsync(message, HttpCompletionOption.ResponseHeadersRead, cancellationToken)
            .ConfigureAwait(false);

        if (response.IsSuccessStatusCode)
        {
            return response;
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);

            throw new ApiException(response.StatusCode, body, response.Headers);
        }
    }
}
