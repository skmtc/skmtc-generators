// The program of `wire.test.ts`: it makes requests with the hand-written
// client and checks the URL, the headers and the body of each. A stub in
// place of a server gives the responses that the client throws for. It
// ends with a status of 1 when a check does not hold.

import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

struct Checks {
    var failures: [String] = []

    mutating func expect<Value: Equatable>(_ actual: Value, _ expected: Value, _ what: String) {
        if actual != expected {
            failures.append("\(what): expected \(expected), got \(actual)")
        }
    }
}

struct Shape: Codable, Sendable {
    var a: String
}

struct Stamped: Codable, Sendable {
    var at: Date
}

let client = APIClient(baseURL: URL(string: "https://api.example.com/v1")!)

func url(_ request: APIRequest) throws -> String {
    try client.urlRequest(for: request).url?.absoluteString ?? ""
}

func get(_ path: String) -> APIRequest {
    APIRequest(method: "GET", path: path)
}

let base = "https://api.example.com/v1"
let instant = Date(timeIntervalSince1970: 1_714_557_600)

var checks = Checks()

// The table "The text of a value in a request" of the README.
checks.expect(try url(get("/owners/{id}").path("id", "a/b c")), "\(base)/owners/a%2Fb%20c", "a string in a path")
checks.expect(try url(get("/pets").query("q", "a&b=c")), "\(base)/pets?q=a%26b%3Dc", "a string in the query")
checks.expect(
    try url(get("/pets").query("limit", 10).query("ratio", 1.5).query("sold", true)),
    "\(base)/pets?limit=10&ratio=1.5&sold=true",
    "a number and a boolean"
)
checks.expect(try url(get("/pets").query("since", instant)), "\(base)/pets?since=2024-05-01T10%3A00%3A00Z", "a date")
checks.expect(
    try url(get("/pets").query("since", instant.addingTimeInterval(0.25))),
    "\(base)/pets?since=2024-05-01T10%3A00%3A00.250Z",
    "a date with a fraction of a second"
)
checks.expect(try url(get("/pets").query("key", Data("hi".utf8))), "\(base)/pets?key=aGk%3D", "a Data")
checks.expect(try url(get("/pets").query("filter", JSONValue.string("new"))), "\(base)/pets?filter=new", "a JSON string")
checks.expect(try url(get("/pets").query("filter", JSONValue.integer(3))), "\(base)/pets?filter=3", "a JSON number")
checks.expect(
    try url(get("/pets").query("shape", Shape(a: "b"))),
    "\(base)/pets?shape=%7B%22a%22%3A%22b%22%7D",
    "an object"
)
checks.expect(try url(get("/pets").query("tags", ["a", "b"])), "\(base)/pets?tags=a&tags=b", "an array in the query")
checks.expect(try url(get("/p/{tags}").path("tags", ["x", "y/z"])), "\(base)/p/x,y%2Fz", "an array in a path")
checks.expect(
    try client.urlRequest(for: get("/pets").header("X-Ids", [1, 2])).value(forHTTPHeaderField: "X-Ids"),
    "1,2",
    "an array in a header"
)

// A value that is `nil` sets nothing.
checks.expect(
    try url(get("/pets").query("limit", Int?.none)),
    "\(base)/pets",
    "a query parameter that is nil"
)
checks.expect(
    try client.urlRequest(for: get("/pets").header("X-Id", String?.none)).value(forHTTPHeaderField: "X-Id"),
    nil,
    "a header that is nil"
)

// A body is JSON, and a date in it keeps its fraction of a second.
let sent = try client.urlRequest(
    for: APIRequest(method: "POST", path: "/pets").body(Stamped(at: instant.addingTimeInterval(0.25)))
)

checks.expect(
    String(decoding: sent.httpBody ?? Data(), as: UTF8.self),
    #"{"at":"2024-05-01T10:00:00.250Z"}"#,
    "a body with a date"
)
checks.expect(sent.value(forHTTPHeaderField: "Content-Type"), "application/json", "the media type of a body")

// The client throws for a status outside 200 to 299, and for a response
// that is not HTTP. A stub answers in place of a server: the path says
// what it answers.
final class Stub: URLProtocol {
    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func stopLoading() {}

    override func startLoading() {
        let url = request.url!
        let body = Data(#"{"message":"gone"}"#.utf8)
        let response: URLResponse = url.path.hasSuffix("/plain")
            ? URLResponse(url: url, mimeType: nil, expectedContentLength: body.count, textEncodingName: nil)
            : HTTPURLResponse(url: url, statusCode: 404, httpVersion: nil, headerFields: nil)!

        client?.urlProtocol(self, didReceive: response, cacheStoragePolicy: .notAllowed)
        client?.urlProtocol(self, didLoad: body)
        client?.urlProtocolDidFinishLoading(self)
    }
}

struct Gone: Codable, Equatable {
    var message: String
}

let configuration = URLSessionConfiguration.ephemeral
configuration.protocolClasses = [Stub.self]

let stubbed = APIClient(baseURL: URL(string: base)!, session: URLSession(configuration: configuration))

do {
    _ = try await stubbed.data(for: get("/pets/7"))
    checks.failures.append("a status of 404: no error")
} catch let error as APIError {
    checks.expect(error.statusCode, 404, "the status of an APIError")
    checks.expect(error.response.statusCode, 404, "the response of an APIError")
    checks.expect(String(decoding: error.body, as: UTF8.self), #"{"message":"gone"}"#, "the body of an APIError")
    checks.expect(try error.decode(Gone.self), Gone(message: "gone"), "the body of an APIError as a model")
} catch {
    checks.failures.append("a status of 404: \(error) is no APIError")
}

do {
    _ = try await stubbed.data(for: get("/plain"))
    checks.failures.append("a response that is not HTTP: no error")
} catch let error as URLError {
    checks.expect(error.code, .badServerResponse, "a response that is not HTTP")
} catch {
    checks.failures.append("a response that is not HTTP: \(error) is no URLError")
}

if !checks.failures.isEmpty {
    print(checks.failures.joined(separator: "\n"))
    exit(1)
}
