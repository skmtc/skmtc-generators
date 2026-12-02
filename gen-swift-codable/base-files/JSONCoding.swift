// This file is written by hand and is not generated. Copy it into the
// module of the generated models.
//
// It needs macOS 12, iOS 15, tvOS 15 or watchOS 8, or later: it calls
// `Date.ISO8601FormatStyle`.

import Foundation

/// How the models are read from JSON and written to JSON: a `Date` is
/// RFC 3339 text, as an API writes a `date-time`.
///
///     let order = try JSONCoding.decoder().decode(Order.self, from: data)
///     let data = try JSONCoding.encoder().encode(order)
public enum JSONCoding {
    /// An encoder that writes a `Date` as RFC 3339 text.
    public static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .custom { date, encoder in
            var container = encoder.singleValueContainer()
            try container.encode(text(of: date))
        }
        return encoder
    }

    /// A decoder that reads a `Date` from RFC 3339 text, with or without
    /// a fraction of a second.
    public static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .custom { decoder in
            let container = try decoder.singleValueContainer()
            let text = try container.decode(String.self)

            guard let date = (try? fractionalDateStyle.parse(text)) ?? (try? dateStyle.parse(text)) else {
                throw DecodingError.dataCorruptedError(
                    in: container,
                    debugDescription: "'\(text)' is not an RFC 3339 date and time"
                )
            }

            return date
        }
        return decoder
    }

    /// The form of a date and time with no fraction of a second: `2024-05-01T10:00:00Z`.
    /// A format style is a value: it is made once, and is safe to use from many tasks.
    static let dateStyle = Date.ISO8601FormatStyle()

    /// The form of a date and time with a fraction of a second: `2024-05-01T10:00:00.250Z`.
    static let fractionalDateStyle = Date.ISO8601FormatStyle(includingFractionalSeconds: true)

    /// A date and time as RFC 3339 text: `2024-05-01T10:00:00Z`. A date
    /// with a fraction of a second keeps its milliseconds:
    /// `2024-05-01T10:00:00.250Z`.
    public static func text(of date: Date) -> String {
        date.timeIntervalSince1970.rounded(.down) == date.timeIntervalSince1970
            ? dateStyle.format(date)
            : fractionalDateStyle.format(date)
    }
}
