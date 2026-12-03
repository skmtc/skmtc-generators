<?php

declare(strict_types=1);

// The namespace of the generated services: the folder `Api`, below the
// prefix that `settings.packages` gives it. Change it to yours.
namespace Api;

use JsonException;
use Psr\Http\Message\ResponseInterface;
use RuntimeException;

/**
 * The error of a response with a status that is not 2xx.
 *
 * This file is written by hand, once. The generator does not write it:
 * it is the same for every document.
 *
 * ```php
 * try {
 *     $pet = $client->pets()->getApiPetsPetId(7);
 * } catch (ApiException $error) {
 *     $error->statusCode; // 404
 *     $error->body;       // ['message' => 'No such pet.']
 * }
 * ```
 */
final class ApiException extends RuntimeException
{
    /** The status of the response: 404. */
    public readonly int $statusCode;

    /** The decoded JSON of the response. For a body that is not JSON, its text. */
    public readonly mixed $body;

    public function __construct(
        public readonly ResponseInterface $response,
    ) {
        $this->statusCode = $response->getStatusCode();
        $this->body = self::read($response);

        parent::__construct(
            sprintf('The API answered %d %s.', $this->statusCode, $response->getReasonPhrase()),
            $this->statusCode,
        );
    }

    private static function read(ResponseInterface $response): mixed
    {
        try {
            return ApiTransport::decode($response);
        } catch (JsonException) {
            return (string) $response->getBody();
        }
    }
}
