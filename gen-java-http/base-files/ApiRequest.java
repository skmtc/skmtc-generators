// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the package to the package of that folder.

package api;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * One request to the API: a method, a path below the base URL of the
 * client, and the values that fill it.
 *
 * <p>Each generated method makes one and gives it to {@link ApiClient#send}.
 * A request holds its values as they are. The client writes each of them as
 * text when it sends the request.
 */
public final class ApiRequest {
  /** The media type of a body that names no other. */
  static final String JSON = "application/json";

  private final String method;
  private final String path;
  private final Map<String, Object> pathParameters = new LinkedHashMap<>();
  private final List<Map.Entry<String, Object>> queryParameters = new ArrayList<>();
  private final Map<String, Object> headers = new LinkedHashMap<>();
  private Object body;
  private boolean hasBody;
  private String contentType = JSON;

  /**
   * Makes a request.
   *
   * @param method The HTTP method: {@code GET}.
   * @param path The path as the document writes it: {@code /pets/{petId}}.
   */
  public ApiRequest(String method, String path) {
    this.method = method;
    this.path = path;
  }

  /**
   * Sets the value of a {@code {name}} of the path.
   *
   * @param name The name between the braces.
   * @param value The value. The client escapes it.
   * @return This request.
   */
  public ApiRequest path(String name, Object value) {
    pathParameters.put(name, value);

    return this;
  }

  /**
   * Adds a query parameter. A value that is {@code null} adds none. A
   * collection adds one parameter for each item: {@code tags=a&tags=b}.
   *
   * @param name The name of the parameter.
   * @param value The value.
   * @return This request.
   */
  public ApiRequest query(String name, Object value) {
    if (value != null) {
      queryParameters.add(Map.entry(name, value));
    }

    return this;
  }

  /**
   * Sets a header. A value that is {@code null} sets none. A collection is
   * sent with commas between its items: {@code a,b}.
   *
   * @param name The name of the header.
   * @param value The value.
   * @return This request.
   */
  public ApiRequest header(String name, Object value) {
    if (value != null) {
      headers.put(name, value);
    }

    return this;
  }

  /**
   * Sets the body, which the client sends as JSON. A value that is
   * {@code null} is sent as {@code null}.
   *
   * @param value The body.
   * @return This request.
   */
  public ApiRequest body(Object value) {
    return body(value, JSON);
  }

  /**
   * Sets the body, for JSON of another media type, such as
   * {@code application/merge-patch+json}.
   *
   * @param value The body.
   * @param mediaType The value of the {@code Content-Type} header.
   * @return This request.
   */
  public ApiRequest body(Object value, String mediaType) {
    body = value;
    hasBody = true;
    contentType = mediaType;

    return this;
  }

  /**
   * Sets a body that can be absent. A value that is {@code null} sends no
   * body and no {@code Content-Type}.
   *
   * @param value The body, or {@code null}.
   * @return This request.
   */
  public ApiRequest optionalBody(Object value) {
    return optionalBody(value, JSON);
  }

  /**
   * Sets a body of another JSON media type that can be absent.
   *
   * @param value The body, or {@code null}.
   * @param mediaType The value of the {@code Content-Type} header.
   * @return This request.
   */
  public ApiRequest optionalBody(Object value, String mediaType) {
    return value == null ? this : body(value, mediaType);
  }

  /**
   * Returns the HTTP method.
   *
   * @return The method.
   */
  public String method() {
    return method;
  }

  /**
   * Returns the path, with each {@code {name}} as the document writes it.
   *
   * @return The path.
   */
  public String path() {
    return path;
  }

  Map<String, Object> pathParameters() {
    return Collections.unmodifiableMap(pathParameters);
  }

  List<Map.Entry<String, Object>> queryParameters() {
    return Collections.unmodifiableList(queryParameters);
  }

  Map<String, Object> headers() {
    return Collections.unmodifiableMap(headers);
  }

  Object body() {
    return body;
  }

  boolean hasBody() {
    return hasBody;
  }

  String contentType() {
    return contentType;
  }
}
