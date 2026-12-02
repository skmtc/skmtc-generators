<?php

declare(strict_types=1);

use GuzzleHttp\Client as GuzzleClient;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Psr\Http\Message\RequestInterface;

/**
 * A fake server: it answers each request with the next response, and
 * keeps the requests that the SDK sent.
 */
final class FakeServer
{
    /** @var list<array{request: RequestInterface}> */
    private array $history = [];

    public readonly Api\Client $client;

    public function __construct(Response ...$responses)
    {
        $stack = HandlerStack::create(new MockHandler($responses));
        $stack->push(Middleware::history($this->history));

        $this->client = new Api\Client(new Api\ApiTransport(new GuzzleClient([
            'handler' => $stack,
            'base_uri' => 'https://api.example.test/v1/',
        ])));
    }

    /** The last request that the SDK sent. */
    public function request(): RequestInterface
    {
        return $this->history[array_key_last($this->history)]['request'];
    }
}

/** Fails the script when the two values differ. */
function same(mixed $expected, mixed $actual, string $what): void
{
    if ($expected !== $actual) {
        throw new RuntimeException(sprintf(
            "%s:\n  expected %s\n  actual   %s",
            $what,
            var_export($expected, true),
            var_export($actual, true),
        ));
    }
}
