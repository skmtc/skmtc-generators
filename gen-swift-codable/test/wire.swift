// The program of `wire.test.ts`: it reads and writes JSON with the
// generated models of the fixture and the files of `base-files/`. It
// ends with a status of 1 when a check does not hold.

import Foundation

struct Checks {
    var failures: [String] = []

    mutating func expect<Value: Equatable>(_ actual: Value, _ expected: Value, _ what: String) {
        if actual != expected {
            failures.append("\(what): expected \(expected), got \(actual)")
        }
    }
}

func read<Model: Decodable>(_ type: Model.Type, _ json: String) throws -> Model {
    try JSONCoding.decoder().decode(type, from: Data(json.utf8))
}

func write(_ value: some Encodable) throws -> String {
    let encoder = JSONCoding.encoder()
    encoder.outputFormatting = [.sortedKeys]
    return String(decoding: try encoder.encode(value), as: UTF8.self)
}

struct Stamped: Codable, Equatable {
    var at: Date
}

var checks = Checks()

// A union that its discriminator decides reads the member of the value.
let dog = try read(Pet.self, #"{"kind":"dog"}"#)

checks.expect(dog, .dog(Dog(kind: .dog)), "a dog is read as the case dog")
checks.expect(try write(dog), #"{"kind":"dog"}"#, "a union is written as its member")
checks.expect(try? read(Pet.self, #"{"kind":"fish"}"#), nil, "a value of no member is refused")

// JSONValue keeps an integer above 2^53.
let big = try read(JSONValue.self, #"{"big":9007199254740993,"half":1.5}"#)

checks.expect(try write(big), #"{"big":9007199254740993,"half":1.5}"#, "an integer above 2^53 stays as it is")

// JSONValue reads and writes a date as the models do.
let stamped = try read(JSONValue.self, #"{"at":"2024-05-01T10:00:00Z"}"#)

checks.expect(
    try stamped.decode(Stamped.self),
    Stamped(at: Date(timeIntervalSince1970: 1_714_557_600)),
    "a member with a date is read from JSONValue"
)
checks.expect(
    try write(JSONValue(encoding: Stamped(at: Date(timeIntervalSince1970: 0)))),
    #"{"at":"1970-01-01T00:00:00Z"}"#,
    "a member with a date is written to JSONValue as text"
)

// A date keeps its fraction of a second.
checks.expect(
    try write(read([Date].self, #"["2024-05-01T10:00:00.250Z","2024-05-01T10:00:00Z"]"#)),
    #"["2024-05-01T10:00:00.250Z","2024-05-01T10:00:00Z"]"#,
    "a date is written with the fraction that it has"
)

// A key that is absent and a key that is null both read as nil.
let absent = try read(Order.self, #"{"id":"o1","status":"pending","items":[]}"#)
let null = try read(Order.self, #"{"id":"o1","status":"pending","items":[],"notes":null}"#)

checks.expect(absent.notes, nil, "an absent key reads as nil")
checks.expect(null.notes, nil, "a null key reads as nil")
checks.expect(absent, null, "an absent key and a null key give one value")

// A required property that can be null is written as null when it is nil.
checks.expect(
    try write(Address(line1: "a", line2: nil, city: "c")),
    #"{"city":"c","line1":"a","line2":null}"#,
    "a required nullable key is written as null"
)
checks.expect(
    try read(Address.self, #"{"city":"c","line1":"a","line2":null}"#),
    Address(line1: "a", line2: nil, city: "c"),
    "a required null key reads as nil"
)

// Indirect is on the wire the JSON of its value.
let child = #"{"name":"b","parent":{"name":"a"}}"#
let category = try read(Category.self, child)

checks.expect(category.parent?.value.name, "a", "Indirect reads the value inside it")
checks.expect(try write(category), child, "Indirect writes the JSON of its value")
checks.expect(
    try write(Category(name: "b", parent: Indirect(Category(name: "a")))),
    child,
    "a value made in code writes the same JSON"
)

if !checks.failures.isEmpty {
    print(checks.failures.joined(separator: "\n"))
    exit(1)
}
