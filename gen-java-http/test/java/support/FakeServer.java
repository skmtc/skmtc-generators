// Test code for the generated SDK: a server that records each request and
// answers with what the test sets.

package api;

import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

final class FakeServer implements AutoCloseable {
  private final HttpServer server;

  /** The answer to the next request. */
  int status = 200;
  String responseBody = "";

  /** The last request. */
  String method;
  String path;
  String query;
  String body;
  Headers headers;

  FakeServer() throws IOException {
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);

    server.createContext("/", exchange -> {
      method = exchange.getRequestMethod();
      path = exchange.getRequestURI().getRawPath();
      query = exchange.getRequestURI().getRawQuery();
      headers = exchange.getRequestHeaders();
      body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);

      byte[] response = responseBody.getBytes(StandardCharsets.UTF_8);

      exchange.getResponseHeaders().set("Content-Type", "application/json");
      exchange.sendResponseHeaders(status, response.length == 0 ? -1 : response.length);

      if (response.length > 0) {
        exchange.getResponseBody().write(response);
      }

      exchange.close();
    });

    server.start();
  }

  /** A client of this server, below `/v1`. */
  ApiClient.Builder client() {
    return ApiClient.builder().baseUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/v1/");
  }

  /** Sets the answer to the next request. */
  void answer(int status, String responseBody) {
    this.status = status;
    this.responseBody = responseBody;
  }

  @Override
  public void close() {
    server.stop(0);
  }

  /** Fails the test when the two values differ. */
  static void assertEquals(Object expected, Object actual, String what) {
    if (!Objects.equals(expected, actual)) {
      throw new AssertionError(what + ": expected <" + expected + ">, got <" + actual + ">");
    }
  }

  /** Code of a test that can throw: a call of the SDK throws {@code IOException}. */
  interface Code {
    void run() throws Exception;
  }

  /** Fails the test when the code does not throw the exception. */
  static <T extends Throwable> T assertThrows(Class<T> type, Code code, String what) {
    try {
      code.run();
    } catch (Throwable thrown) {
      if (type.isInstance(thrown)) {
        return type.cast(thrown);
      }

      throw new AssertionError(what + ": expected " + type.getName() + ", got " + thrown, thrown);
    }

    throw new AssertionError(what + ": expected " + type.getName() + ", and nothing was thrown");
  }
}
