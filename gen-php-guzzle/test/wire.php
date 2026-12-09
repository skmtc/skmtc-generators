<?php

declare(strict_types=1);

// Calls the edge SDK against a fake server: the text of each value on the
// wire, and the names that PHP cannot write as they are.

use Acme\Shop\Model\GetApiFilesFilterParam;
use Acme\Shop\Model\GetApiFilesOrderParam;
use Acme\Shop\Model\Kind;
use Acme\Shop\Model\Thing;
use GuzzleHttp\Psr7\Response;

require __DIR__ . '/support.php';

// Each value has its wire text in the path, the query and the headers.
$server = new FakeServer(new Response(204));
$server->client->things()->patchApiThingsThingIdPartsPartId(
    'a/b c',
    [1, 2],
    3,
    'acme',
    body: new Thing(name: 'bolt', kind: Kind::Small),
    dryRun: false,
    tags: ['x y', 'z'],
    body2: 'b',
    data2: 'd',
    sortBy: 'name',
    sortBy2: 'age',
    this_: 't',
);

same(
    'https://api.example.test/v1/things/a%2Fb%20c/parts/1,2?dry_run=false&tags=x%20y&tags=z&version=3&body=b&data=d&sort-by=name&sort_by=age',
    (string) $server->request()->getUri(),
    'the URI with each kind of value',
);
same('acme', $server->request()->getHeaderLine('X-Tenant'), 'a required header');
same('t', $server->request()->getHeaderLine('this'), 'a header named this');
same('{"name":"bolt","kind":"small"}', (string) $server->request()->getBody(), 'the body of a patch');
same('application/merge-patch+json', $server->request()->getHeaderLine('Content-Type'), 'the content type of another JSON type');

// A query parameter that is an object is one pair for each of its properties.
$server = new FakeServer(new Response(204));
$server->client->files()->getApiFiles(new GetApiFilesFilterParam(name: 'a b'));

same('https://api.example.test/v1/files?name=a%20b', (string) $server->request()->getUri(), 'a query parameter that is an object');

// A map keeps its keys: one pair for each. A list in the same query is one pair for each item.
$server = new FakeServer(new Response(204));
$server->client->files()->getApiFiles(meta: ['k1' => 'v1', 'k2' => 'v 2'], xLabels: ['a' => 'b'], order: GetApiFilesOrderParam::Desc);

same('https://api.example.test/v1/files?k1=v1&k2=v%202&order=desc', (string) $server->request()->getUri(), 'a query parameter that is a map');
same('{"a":"b"}', $server->request()->getHeaderLine('X-Labels'), 'a header that is a map');

// A body that is not given is not sent.
$server = new FakeServer(new Response(204));
$server->client->things()->patchApiThingsThingIdPartsPartId('a', [1], 3, 'acme');

same('', (string) $server->request()->getBody(), 'a body that is not given');
same(false, $server->request()->hasHeader('Content-Type'), 'the content type of a body that is not given');
same('https://api.example.test/v1/things/a/parts/1?version=3', (string) $server->request()->getUri(), 'the URI with the required values only');

// A path parameter cannot leave its path.
foreach (['', '.', '..'] as $part) {
    $server = new FakeServer(new Response(204));

    try {
        $server->client->things()->patchApiThingsThingIdPartsPartId($part, [1], 3, 'acme');
        throw new RuntimeException(sprintf('The path part "%s" did not throw.', $part));
    } catch (InvalidArgumentException) {
    }
}

// A body that is a list of classes is a JSON list, and a scalar response is itself.
$server = new FakeServer(new Response(200, [], '2'));
$count = $server->client->things()->updateApiThings([new Thing(name: 'a'), new Thing(name: 'b')]);

same('[{"name":"a"},{"name":"b"}]', (string) $server->request()->getBody(), 'the body of a list');
same(2, $count, 'a scalar response');

// A map response keeps its keys.
$server = new FakeServer(new Response(200, [], '{"first":{"name":"a"}}'));
$things = $server->client->things()->getApiThings();

same(['first'], array_keys($things), 'the keys of a map response');
same('a', $things['first']->name, 'a value of a map response');

// A response that can be null is null.
$server = new FakeServer(new Response(200, [], 'null'));
same(null, $server->client->things()->getApiThingsLatest(), 'a null response');

$server = new FakeServer(new Response(200, [], '{"name":"new"}'));
same('new', $server->client->things()->getApiThingsLatest()?->name, 'a response that can be null and is not');

// An operation with no tag is in the default service, and a tag that is not a name has one.
$server = new FakeServer(new Response(204));
$server->client->default()->getApiPing();
same('https://api.example.test/v1/ping', (string) $server->request()->getUri(), 'the URI of the default service');

$server = new FakeServer(new Response(200, [], '{"any":[1,"two"]}'));
same(['any' => [1, 'two']], $server->client->petStore()->createApiPetStoreOpen(), 'a response of any value');
