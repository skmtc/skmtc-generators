// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the namespace to the one of that folder.

#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;

namespace Api;

/// <summary>
/// One request to the API: its method, its path, and the values of its
/// parameters. A generated method makes one, and gives it to the
/// <see cref="ApiClient"/>.
/// </summary>
/// <remarks>
/// A value is written as its JSON, with no quotes around a string. So a
/// date is ISO 8601 text, an enum is its value in the document, and a
/// <c>byte[]</c> is base64.
/// </remarks>
public sealed class ApiRequest
{
    private readonly List<KeyValuePair<string, object?>> _pathValues = [];
    private readonly List<KeyValuePair<string, object>> _queryValues = [];
    private readonly List<KeyValuePair<string, object>> _headerValues = [];
    private Func<JsonSerializerOptions, HttpContent>? _content;

    /// <summary>
    /// Makes a request.
    /// </summary>
    /// <param name="method">The HTTP method.</param>
    /// <param name="path">The path as the document writes it: <c>/pets/{petId}</c>.</param>
    public ApiRequest(HttpMethod method, string path)
    {
        Method = method;
        Path = path;
    }

    /// <summary>
    /// The HTTP method.
    /// </summary>
    public HttpMethod Method { get; }

    /// <summary>
    /// The path as the document writes it.
    /// </summary>
    public string Path { get; }

    /// <summary>
    /// Sets the value of the <c>{name}</c> part of the path. A path has no
    /// place for a value that is <c>null</c>: it stops the request.
    /// </summary>
    public ApiRequest WithPath(string name, object? value)
    {
        _pathValues.Add(new(name, value));

        return this;
    }

    /// <summary>
    /// Adds a query parameter. A value that is <c>null</c> adds none. An
    /// array adds one parameter for each item.
    /// </summary>
    public ApiRequest WithQuery(string name, object? value)
    {
        if (value is not null)
        {
            _queryValues.Add(new(name, value));
        }

        return this;
    }

    /// <summary>
    /// Sets a header. A value that is <c>null</c> sets none. The items of
    /// an array have commas between them.
    /// </summary>
    public ApiRequest WithHeader(string name, object? value)
    {
        if (value is not null)
        {
            _headerValues.Add(new(name, value));
        }

        return this;
    }

    /// <summary>
    /// Sets the body, which is sent as JSON. A value that is <c>null</c>
    /// is sent as <c>null</c>.
    /// </summary>
    /// <remarks>
    /// The JSON is written before the request is sent, so the request has
    /// a <c>Content-Length</c> and is not sent in chunks.
    /// </remarks>
    public ApiRequest WithBody<T>(T body, string contentType = "application/json")
    {
        _content = options =>
        {
            var content = new ByteArrayContent(JsonSerializer.SerializeToUtf8Bytes(body, options));

            content.Headers.ContentType = MediaTypeHeaderValue.Parse(contentType);

            return content;
        };

        return this;
    }

    /// <summary>
    /// Sets a body that the API does not need. A value that is
    /// <c>null</c> sends no body.
    /// </summary>
    public ApiRequest WithOptionalBody<T>(T? body, string contentType = "application/json")
    {
        return body is null ? this : WithBody(body, contentType);
    }

    /// <summary>
    /// Makes the message that an <see cref="HttpClient"/> sends. Its URI is
    /// relative to the base address of that client.
    /// </summary>
    /// <exception cref="ArgumentException">A value of the path is <c>null</c>, empty, <c>.</c> or <c>..</c>. A server can read such a path as another resource.</exception>
    public HttpRequestMessage ToMessage(JsonSerializerOptions options)
    {
        var path = _pathValues.Aggregate(
            Path.TrimStart('/'),
            (current, pair) => current.Replace($"{{{pair.Key}}}", ToSegment(pair, options)));

        var query = string.Join(
            "&",
            _queryValues.SelectMany(pair => ToTexts(pair.Value, options)
                .Select(text => $"{Uri.EscapeDataString(pair.Key)}={Uri.EscapeDataString(text)}")));

        var message = new HttpRequestMessage(
            Method,
            new Uri(query.Length == 0 ? path : $"{path}?{query}", UriKind.Relative));

        foreach (var pair in _headerValues)
        {
            message.Headers.TryAddWithoutValidation(pair.Key, string.Join(",", ToTexts(pair.Value, options)));
        }

        message.Content = _content?.Invoke(options);

        return message;
    }

    private static string ToSegment(KeyValuePair<string, object?> pair, JsonSerializerOptions options)
    {
        var text = pair.Value is null ? "" : string.Join(",", ToTexts(pair.Value, options));

        if (text is "" or "." or "..")
        {
            throw new ArgumentException($"The path parameter '{pair.Key}' cannot be '{text}'.", pair.Key);
        }

        return Uri.EscapeDataString(text);
    }

    private static IEnumerable<string> ToTexts(object value, JsonSerializerOptions options)
    {
        var element = JsonSerializer.SerializeToElement(value, value.GetType(), options);

        return element.ValueKind == JsonValueKind.Array
            ? element.EnumerateArray().Select(ToText)
            : [ToText(element)];
    }

    private static string ToText(JsonElement element)
    {
        return element.ValueKind == JsonValueKind.String ? element.GetString()! : element.GetRawText();
    }
}
