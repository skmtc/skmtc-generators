<?php

declare(strict_types=1);

// The namespace of the generated services: the folder `Api`, below the
// prefix that `settings.packages` gives it. Change it to yours.
namespace Api;

use BackedEnum;
use GuzzleHttp\ClientInterface;
use GuzzleHttp\Exception\GuzzleException;
use GuzzleHttp\Psr7\Query;
use GuzzleHttp\RequestOptions;
use InvalidArgumentException;
use JsonException;
use Psr\Http\Message\ResponseInterface;

/**
 * Sends the requests of the generated services with a Guzzle client, and
 * reads the JSON of each response.
 *
 * This file is written by hand, once. The generator does not write it:
 * it is the same for every document. Change it to add what your API
 * needs, such as a retry or a header on each request.
 *
 * ```php
 * $client = new Client(new Transport(new \GuzzleHttp\Client([
 *     'base_uri' => 'https://api.example.com/v1/',
 *     'headers' => ['Authorization' => 'Bearer ' . $token],
 * ])));
 * ```
 *
 * End the base URI with a slash. Each path of a service has no leading
 * slash, so Guzzle keeps the path of the base URI.
 */
final readonly class Transport
{
    public function __construct(
        private ClientInterface $client,
    ) {
    }

    /**
     * Sends one request and returns the decoded JSON of the response, or
     * null for a response with no body.
     *
     * @param string $path The path below the base URI, with no leading slash.
     * @param array<string, mixed> $query The query parameters by name. A null is left out.
     * @param array<string, mixed> $headers The headers by name. A null is left out.
     * @param mixed $body The value that is sent as JSON. Null sends no body.
     *
     * @throws ApiException For a response with a status that is not 2xx.
     * @throws GuzzleException For a request that got no response.
     * @throws JsonException For a body that is not JSON.
     */
    public function request(
        string $method,
        string $path,
        array $query = [],
        array $headers = [],
        mixed $body = null,
        string $contentType = 'application/json',
    ): mixed {
        $options = [
            RequestOptions::HTTP_ERRORS => false,
            RequestOptions::QUERY => Query::build(self::toQuery($query)),
            RequestOptions::HEADERS => ['Accept' => 'application/json', ...self::toHeaders($headers)],
        ];

        if ($body !== null) {
            $options[RequestOptions::HEADERS]['Content-Type'] = $contentType;
            $options[RequestOptions::BODY] = json_encode($body, JSON_THROW_ON_ERROR);
        }

        $response = $this->client->request($method, $path, $options);

        if ($response->getStatusCode() < 200 || $response->getStatusCode() >= 300) {
            throw new ApiException($response);
        }

        return self::decode($response);
    }

    /**
     * Writes each value into the path, in the order of its `%s`. A value
     * is escaped, so it is always one part of the path. The items of an
     * array have a comma between them.
     *
     * @throws InvalidArgumentException For a value that a server reads as
     *     another path: an empty one, `.` and `..`.
     */
    public static function expandPath(string $format, mixed ...$values): string
    {
        return vsprintf($format, array_map(self::toPathPart(...), $values));
    }

    /**
     * The decoded JSON of a response, or null for a response with no body.
     *
     * @throws JsonException
     */
    public static function decode(ResponseInterface $response): mixed
    {
        $content = (string) $response->getBody();

        return $content === '' ? null : json_decode($content, true, 512, JSON_THROW_ON_ERROR);
    }

    private static function toPathPart(mixed $value): string
    {
        $text = implode(',', array_map(
            static fn (mixed $item): string => rawurlencode(self::toText($item)),
            is_array($value) ? $value : [$value],
        ));

        if ($text === '' || $text === '.' || $text === '..') {
            throw new InvalidArgumentException(sprintf('"%s" cannot be a part of a path.', $text));
        }

        return $text;
    }

    /**
     * The query in the form that Guzzle builds: an array is one pair for
     * each item (`tag=a&tag=b`).
     *
     * @param array<string, mixed> $query
     * @return array<string, string|list<string>>
     */
    private static function toQuery(array $query): array
    {
        return array_map(
            static fn (mixed $value): string|array => is_array($value)
                ? array_map(self::toText(...), array_values($value))
                : self::toText($value),
            array_filter($query, static fn (mixed $value): bool => $value !== null),
        );
    }

    /**
     * The headers as text: the items of an array have a comma between them.
     *
     * @param array<string, mixed> $headers
     * @return array<string, string>
     */
    private static function toHeaders(array $headers): array
    {
        return array_map(
            static fn (mixed $value): string => is_array($value)
                ? implode(',', array_map(self::toText(...), $value))
                : self::toText($value),
            array_filter($headers, static fn (mixed $value): bool => $value !== null),
        );
    }

    /** A value as the text of a path, a query or a header: `true`, `7`, the value of an enum. */
    private static function toText(mixed $value): string
    {
        return match (true) {
            is_bool($value) => $value ? 'true' : 'false',
            $value instanceof BackedEnum => (string) $value->value,
            default => (string) $value,
        };
    }
}
