// The program of `wire.test.ts`: it makes requests with the hand-written
// client and checks the URL, the headers and the body of each. It sends
// nothing. It ends with a status of 1 when a check does not hold.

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

if !checks.failures.isEmpty {
    print(checks.failures.joined(separator: "\n"))
    exit(1)
}
