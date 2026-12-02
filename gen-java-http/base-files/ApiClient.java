// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the package to the package of that folder.

package api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Sends each request of the SDK, and reads each response.
 *
 * <pre>{@code
 * ApiClient client = ApiClient.builder()
 *     .baseUrl("https://api.example.com")
 *     .authToken(token)
 *     .build();
 *
 * Api api = new Api(client);
 * }</pre>
 *
 * <p>A client is safe for use by many threads.
 */
public final class ApiClient {
  private static final Pattern PLACEHOLDER = Pattern.compile("\\{([^{}]+)\\}");

  /** The path values that a server could read as another path. */
  private static final Set<String> UNSAFE_PATH_VALUES = Set.of("", ".", "..");

  private final HttpClient httpClient;
  private final ObjectMapper objectMapper;
  private final String baseUrl;
  private final Map<String, String> headers;
  private final Duration timeout;

  private ApiClient(Builder builder) {
    if (builder.baseUrl == null) {
      throw new IllegalStateException("The client has no base URL. Set one with baseUrl.");
    }

    httpClient = builder.httpClient == null ? HttpClient.newHttpClient() : builder.httpClient;
    objectMapper = builder.objectMapper == null ? defaultObjectMapper() : builder.objectMapper;
    baseUrl = builder.baseUrl.replaceAll("/+$", "");
    headers = new LinkedHashMap<>(builder.headers);
    timeout = builder.timeout;
  }

  /**
   * Returns a builder of a client.
   *
   * @return The builder.
   */
  public static Builder builder() {
    return new Builder();
  }

  /**
   * The mapper of a client that sets none. It finds each Jackson module on
   * the class path, such as {@code jackson-datatype-jsr310} for the types of
   * {@code java.time}, and writes a date as text. It reads a value that an
   * enum does not know as the constant {@code UNDEFINED} of the enum, so a
   * value that the API adds later does not stop the read.
   */
  private static ObjectMapper defaultObjectMapper() {
    return new ObjectMapper()
        .findAndRegisterModules()
        .enable(DeserializationFeature.READ_UNKNOWN_ENUM_VALUES_USING_DEFAULT_VALUE)
        .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
  }

  /**
   * Returns the URL that each request starts with.
   *
   * @return The base URL, with no trailing slash.
   */
  public String baseUrl() {
    return baseUrl;
  }

  /**
   * Sends a request and reads the JSON of the response.
   *
   * @param <T> The type of the value of the response.
   * @param request The request.
   * @param type The type to read the body into.
   * @return The value of the response, or {@code null} when the response has no body.
   * @throws ApiException When the status of the response is outside 200 to 299.
   * @throws UncheckedIOException When the request cannot be sent, or the body cannot be read.
   */
  public <T> T send(ApiRequest request, TypeReference<T> type) {
    byte[] body = execute(request).body();

    if (new String(body, StandardCharsets.UTF_8).isBlank()) {
      return null;
    }

    try {
      return objectMapper.readValue(body, type);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /**
   * Sends a request whose response has no body to read.
   *
   * @param request The request.
   * @throws ApiException When the status of the response is outside 200 to 299.
   * @throws UncheckedIOException When the request cannot be sent.
   */
  public void send(ApiRequest request) {
    execute(request);
  }

  private HttpResponse<byte[]> execute(ApiRequest request) {
    URI uri = toUri(request);

    HttpRequest.Builder builder = HttpRequest.newBuilder(uri)
        .method(request.method(), toBodyPublisher(request))
        .header("Accept", ApiRequest.JSON);

    if (timeout != null) {
      builder.timeout(timeout);
    }

    if (request.hasBody()) {
      builder.header("Content-Type", request.contentType());
    }

    // setHeader replaces: a header of the client replaces a default, and a
    // header of the request replaces both.
    headers.forEach(builder::setHeader);
    request.headers().forEach((name, value) -> builder.setHeader(name, toJoinedText(value)));

    HttpResponse<byte[]> response = exchange(builder.build());

    if (response.statusCode() < 200 || response.statusCode() > 299) {
      throw new ApiException(
          request.method(),
          uri.toString(),
          response.statusCode(),
          response.headers(),
          new String(response.body(), StandardCharsets.UTF_8));
    }

    return response;
  }

  private HttpResponse<byte[]> exchange(HttpRequest httpRequest) {
    try {
      return httpClient.send(httpRequest, HttpResponse.BodyHandlers.ofByteArray());
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    } catch (InterruptedException e) {
      // The thread stays interrupted for its owner.
      Thread.currentThread().interrupt();

      InterruptedIOException interrupted = new InterruptedIOException("The request was interrupted");
      interrupted.initCause(e);

      throw new UncheckedIOException(interrupted);
    }
  }

  private HttpRequest.BodyPublisher toBodyPublisher(ApiRequest request) {
    if (!request.hasBody()) {
      return HttpRequest.BodyPublishers.noBody();
    }

    try {
      return HttpRequest.BodyPublishers.ofByteArray(objectMapper.writeValueAsBytes(request.body()));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** The URL of a request: the base URL, the path with its values, and the query. */
  private URI toUri(ApiRequest request) {
    Map<String, Object> values = request.pathParameters();
    Matcher matcher = PLACEHOLDER.matcher(request.path());
    StringBuilder url = new StringBuilder(baseUrl);

    while (matcher.find()) {
      String name = matcher.group(1);

      if (!values.containsKey(name)) {
        throw new IllegalArgumentException(
            "The path " + request.path() + " has no value for {" + name + "}");
      }

      matcher.appendReplacement(url, Matcher.quoteReplacement(toPathSegment(name, values.get(name))));
    }

    matcher.appendTail(url);

    List<String> pairs = new ArrayList<>();

    for (Map.Entry<String, Object> parameter : request.queryParameters()) {
      for (String text : toTexts(parameter.getValue())) {
        pairs.add(encode(parameter.getKey()) + "=" + encode(text));
      }
    }

    if (!pairs.isEmpty()) {
      url.append('?').append(String.join("&", pairs));
    }

    return URI.create(url.toString());
  }

  /**
   * One value of the path, escaped. A value that a server could read as
   * another path is refused: an empty value, {@code .} and {@code ..}.
   */
  private String toPathSegment(String name, Object value) {
    String text = toJoinedText(value);

    if (value == null || UNSAFE_PATH_VALUES.contains(text)) {
      throw new IllegalArgumentException(
          "The path parameter " + name + " cannot be \"" + text + "\"");
    }

    return encode(text);
  }

  /** Percent-encodes a text, with {@code %20} for a space. */
  private static String encode(String text) {
    return URLEncoder.encode(text, StandardCharsets.UTF_8).replace("+", "%20");
  }

  /** The text of a value in a path or a header: a collection has commas between its items. */
  private String toJoinedText(Object value) {
    return String.join(",", toTexts(value));
  }

  /** The text of each item of a collection, or of the one value. */
  private List<String> toTexts(Object value) {
    if (value instanceof Collection<?> items) {
      return items.stream().map(this::toText).toList();
    }

    return List.of(toText(value));
  }

  /**
   * The text of a value in a path, a query or a header: the text of its
   * JSON, so an enum and a date are written as the API reads them. A JSON
   * string has no quotes, and a number has no exponent.
   */
  private String toText(Object value) {
    JsonNode node = objectMapper.valueToTree(value);

    if (node.isTextual()) {
      return node.asText();
    }

    // A number has no exponent: 10000000, and not 1.0E7.
    return node.isNumber() ? node.decimalValue().toPlainString() : node.toString();
  }

  /** Builds an {@link ApiClient}. */
  public static final class Builder {
    private String baseUrl;
    private HttpClient httpClient;
    private ObjectMapper objectMapper;
    private Duration timeout;
    private final Map<String, String> headers = new LinkedHashMap<>();

    private Builder() {}

    /**
     * Sets the URL that each request starts with.
     *
     * @param baseUrl The URL: {@code https://api.example.com/v1}.
     * @return This builder.
     */
    public Builder baseUrl(String baseUrl) {
      URI uri = URI.create(baseUrl);

      if (uri.getScheme() == null || uri.getHost() == null) {
        throw new IllegalArgumentException(
            "The base URL \"" + baseUrl + "\" has no scheme or no host");
      }

      this.baseUrl = baseUrl;

      return this;
    }

    /**
     * Sets the {@link HttpClient} that sends each request. Use it to set a
     * connect timeout, a proxy or an executor. The default is
     * {@link HttpClient#newHttpClient()}.
     *
     * @param httpClient The client.
     * @return This builder.
     */
    public Builder httpClient(HttpClient httpClient) {
      this.httpClient = httpClient;

      return this;
    }

    /**
     * Sets the {@link ObjectMapper} that writes each body and reads each
     * response. The default finds the Jackson modules on the class path.
     *
     * @param objectMapper The mapper.
     * @return This builder.
     */
    public Builder objectMapper(ObjectMapper objectMapper) {
      this.objectMapper = objectMapper;

      return this;
    }

    /**
     * Sets how long one request can take. The default is no limit.
     *
     * @param timeout The time.
     * @return This builder.
     */
    public Builder timeout(Duration timeout) {
      this.timeout = timeout;

      return this;
    }

    /**
     * Sends the token as a bearer token with each request.
     *
     * @param token The token.
     * @return This builder.
     */
    public Builder authToken(String token) {
      return header("Authorization", "Bearer " + token);
    }

    /**
     * Sets the {@code User-Agent} header of each request.
     *
     * @param userAgent The value of the header.
     * @return This builder.
     */
    public Builder userAgent(String userAgent) {
      return header("User-Agent", userAgent);
    }

    /**
     * Sets a header of each request, such as an API key. A value for
     * {@code Accept} replaces the default, {@code application/json}.
     *
     * @param name The name of the header.
     * @param value The value of the header.
     * @return This builder.
     */
    public Builder header(String name, String value) {
      headers.put(name, value);

      return this;
    }

    /**
     * Makes the client.
     *
     * @return The client.
     * @throws IllegalStateException When no base URL is set.
     */
    public ApiClient build() {
      return new ApiClient(this);
    }
  }
}
