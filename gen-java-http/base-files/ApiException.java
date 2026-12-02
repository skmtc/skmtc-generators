// The hand-written part of the SDK. The code in this file is the same for
// every API, so Skmtc does not generate it. Copy it into the folder of the
// generated files, and change the package to the package of that folder.

package api;

import java.io.IOException;
import java.net.http.HttpHeaders;

/**
 * A response of the API with a status outside 200 to 299.
 *
 * <p>It is an {@link IOException}, as a request that cannot be sent is. So
 * one {@code catch (IOException e)} takes each failure of a call, and a
 * {@code catch (ApiException e)} before it takes the answers of the API.
 *
 * <pre>{@code
 * try {
 *   Pet pet = api.pets().getApiPetsPetId(7L);
 * } catch (ApiException e) {
 *   if (e.statusCode() == 404) {
 *     // e.body() is the body of the response, as the API sent it.
 *   }
 * }
 * }</pre>
 */
public final class ApiException extends IOException {
  private static final long serialVersionUID = 1L;

  /** The longest part of a body that the message holds. */
  private static final int MESSAGE_BODY_LENGTH = 200;

  private final int statusCode;
  private final transient HttpHeaders headers;
  private final String body;

  /**
   * Makes the exception of one response.
   *
   * @param method The HTTP method of the request.
   * @param url The URL of the request.
   * @param statusCode The status of the response.
   * @param headers The headers of the response.
   * @param body The body of the response, as text.
   */
  public ApiException(String method, String url, int statusCode, HttpHeaders headers, String body) {
    super(toMessage(method, url, statusCode, body));

    this.statusCode = statusCode;
    this.headers = headers;
    this.body = body;
  }

  private static String toMessage(String method, String url, int statusCode, String body) {
    String start = method + " " + url + ": " + statusCode;

    if (body.isBlank()) {
      return start;
    }

    return start + " " + (body.length() > MESSAGE_BODY_LENGTH
        ? body.substring(0, MESSAGE_BODY_LENGTH) + "..."
        : body);
  }

  /**
   * Returns the status of the response.
   *
   * @return The status: 404.
   */
  public int statusCode() {
    return statusCode;
  }

  /**
   * Returns the headers of the response.
   *
   * @return The headers, or {@code null} after the exception was serialized.
   */
  public HttpHeaders headers() {
    return headers;
  }

  /**
   * Returns the body of the response, as the API sent it.
   *
   * @return The body. It is empty when the response had none.
   */
  public String body() {
    return body;
  }
}
