// This file is written by hand and is not generated. Copy it into the
// module of the generated services, and change it as you need: add
// retries, logging and other authentication here.
//
// It needs macOS 12, iOS 15, tvOS 15 or watchOS 8, or later: it calls
// `URLSession.data(for:)` and `Date.ISO8601FormatStyle`.

import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// The client of the API: it sends each request of a service with a
/// `URLSession`, and reads the JSON of the response.
///
///     let client = APIClient(baseURL: URL(string: "https://api.example.com")!)
///         .authorized(with: token)
///
///     let pet = try await client.pets.getApiPetsPetId(petId: 7)
///
/// A client is a value. It is safe to use from many tasks.
public struct APIClient: Sendable {
    /// The URL that the path of each request is added to.
    public var baseURL: URL
    /// The session that sends each request: its timeouts, its proxy, its cache.
    public var session: URLSession
    /// The headers of every request, such as an API key.
    public var headers: [String: String]

    public init(baseURL: URL, session: URLSession = .shared, headers: [String: String] = [:]) {
        self.baseURL = baseURL
        self.session = session
        self.headers = headers
    }

    /// A copy of the client that sends `Authorization: Bearer <token>`.
    public func authorized(with token: String) -> APIClient {
        var client = self
        client.headers["Authorization"] = "Bearer \(token)"
        return client
    }

    /// Sends a request, and reads the JSON of the response as `Response`.
    ///
    /// It throws an `APIError` for a status outside 200 to 299, the error
    /// of the session when no response came, and a `DecodingError` when
    /// the body is not a `Response`.
    public func send<Response: Decodable>(_ request: APIRequest) async throws -> Response {
        try APIClient.decoder().decode(Response.self, from: try await data(for: request))
    }

    /// Sends a request whose response has no body that the caller reads.
    public func send(_ request: APIRequest) async throws {
        _ = try await data(for: request)
    }

    /// Sends a request, and returns the body of a response with a status of 200 to 299.
    public func data(for request: APIRequest) async throws -> Data {
        let (data, response) = try await session.data(for: try urlRequest(for: request))

        guard let response = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }

        guard (200..<300).contains(response.statusCode) else {
            throw APIError(statusCode: response.statusCode, body: data, response: response)
        }

        return data
    }

    /// The `URLRequest` of a request: its URL below `baseURL`, its headers and its body.
    public func urlRequest(for request: APIRequest) throws -> URLRequest {
        guard var components = URLComponents(url: baseURL, resolvingAgainstBaseURL: false) else {
            throw URLError(.badURL)
        }

        let base = components.percentEncodedPath.hasSuffix("/")
            ? String(components.percentEncodedPath.dropLast())
            : components.percentEncodedPath

        components.percentEncodedPath = base + request.path

        if !request.query.isEmpty {
            components.percentEncodedQuery = request.query
                .map { "\($0.name)=\($0.value)" }
                .joined(separator: "&")
        }

        guard let url = components.url else {
            throw URLError(.badURL)
        }

        var urlRequest = URLRequest(url: url)
        urlRequest.httpMethod = request.method
        urlRequest.setValue("application/json", forHTTPHeaderField: "Accept")

        for (name, value) in headers.merging(request.headers, uniquingKeysWith: { _, new in new }) {
            urlRequest.setValue(value, forHTTPHeaderField: name)
        }

        if let body = request.body {
            urlRequest.httpBody = try APIClient.encoder().encode(body)
            urlRequest.setValue(request.contentType, forHTTPHeaderField: "Content-Type")
        }

        return urlRequest
    }

    /// The encoder of each body: a `Date` is written as RFC 3339 text.
    public static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var container = encoder.singleValueContainer()
            try container.encode(APIRequest.text(of: date))
        }
        return encoder
    }

    /// The decoder of each response: a `Date` is read from RFC 3339 text,
    /// with or without a fraction of a second.
    public static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let text = try container.decode(String.self)

            guard let date = (try? APIRequest.fractionalDateStyle.parse(text)) ?? (try? APIRequest.dateStyle.parse(text)) else {
                throw DecodingError.dataCorruptedError(
                    in: container,
                    debugDescription: "'\(text)' is not an RFC 3339 date and time"
                )
            }

            return date
        }
        return decoder
    }
}

/// A response with a status outside 200 to 299.
public struct APIError: Swift.Error, Sendable {
    public var statusCode: Int
    /// The body of the response, as the API sent it.
    public var body: Data
    public var response: HTTPURLResponse

    /// The body as a model of the error that the API documents.
    public func decode<Model: Decodable>(_ type: Model.Type) throws -> Model {
        try APIClient.decoder().decode(type, from: body)
    }
}

extension APIError: CustomStringConvertible {
    public var description: String {
        "The API responded with status \(statusCode): \(String(decoding: body, as: UTF8.self))"
    }
}

/// One request of an operation: what a method of a service gives to the client.
///
/// A value that is `nil` sets nothing, so a method passes each parameter
/// that can be absent as it is.
public struct APIRequest: Sendable {
    public var method: String
    /// The path below the base URL, percent-encoded.
    public var path: String
    /// The parameters of the query, percent-encoded.
    public var query: [APIQueryItem] = []
    public var headers: [String: String] = [:]
    public var body: (any Encodable & Sendable)?
    public var contentType = "application/json"

    /// `path` is the path of the document, with its `{name}` parts.
    public init(method: String, path: String) {
        self.method = method
        self.path = path
    }

    /// Puts a value in the place of `{name}` in the path. An array is its items with commas between them.
    public func path(_ name: String, _ value: some Encodable) -> APIRequest {
        var request = self
        request.path = path.replacingOccurrences(
            of: "{\(name)}",
            with: APIRequest.escape(APIRequest.texts(of: value).joined(separator: ","))
        )
        return request
    }

    /// Adds a parameter to the query. An array is one parameter for each item: `tags=a&tags=b`.
    public func query(_ name: String, _ value: (some Encodable)?) -> APIRequest {
        var request = self
        request.query += APIRequest.texts(of: value).map {
            APIQueryItem(name: APIRequest.escape(name), value: APIRequest.escape($0))
        }
        return request
    }

    /// Sets a header. An array is its items with commas between them.
    public func header(_ name: String, _ value: (some Encodable)?) -> APIRequest {
        var request = self
        if let value {
            request.headers[name] = APIRequest.texts(of: value).joined(separator: ",")
        }
        return request
    }

    /// Sets the JSON body. A body that is `nil` is not sent.
    public func body(_ value: (some Encodable & Sendable)?, contentType: String = "application/json") -> APIRequest {
        var request = self
        request.body = value
        request.contentType = contentType
        return request
    }

    /// A text with each character that is not unreserved in a URL percent-encoded.
    static func escape(_ text: String) -> String {
        let unreserved = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        return text.addingPercentEncoding(withAllowedCharacters: unreserved) ?? text
    }

    /// The text of a value in a path, a query or a header, from its JSON.
    /// A string has no quotes, and a number, `true` and `false` are as
    /// JSON writes them. An array gives the text of each item, and `nil`
    /// gives none.
    static func texts(of value: (any Encodable)?) -> [String] {
        guard let value else {
            return []
        }

        if let items = value as? [any Encodable] {
            return items.flatMap { texts(of: $0) }
        }

        guard let json = try? APIClient.encoder().encode(value) else {
            return []
        }

        return [(try? JSONDecoder().decode(String.self, from: json)) ?? String(decoding: json, as: UTF8.self)]
    }

    /// The form of a date and time with no fraction of a second: `2024-05-01T10:00:00Z`.
    /// A format style is a value: it is made once, and is safe to use from many tasks.
    static let dateStyle = Date.ISO8601FormatStyle()

    /// The form of a date and time with a fraction of a second: `2024-05-01T10:00:00.250Z`.
    static let fractionalDateStyle = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

    /// A date and time as RFC 3339 text: `2024-05-01T10:00:00Z`.
    static func text(of date: Date) -> String {
        dateStyle.format(date)
    }
}

/// One parameter of a query, percent-encoded.
public struct APIQueryItem: Hashable, Sendable {
    public var name: String
    public var value: String
}
