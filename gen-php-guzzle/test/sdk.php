<?php

declare(strict_types=1);

// Calls the pet store SDK against a fake server. `checkPhp` loads every
// generated file and the two hand-written files before this script.

use Acme\Shop\Model\NewPet;
use Acme\Shop\Model\Pet;
use Acme\Shop\Model\PetStatus;
use Api\ApiException;
use GuzzleHttp\Psr7\Response;

require __DIR__ . '/support.php';

// A list sends the query and the header, and reads each item into its class.
$server = new FakeServer(new Response(200, [], '[{"id":1,"name":"Rex","status":"sold"}]'));
$pets = $server->client->pets()->getApiPets(limit: 5, status: PetStatus::Sold, xRequestId: 'r-1');

same('GET', $server->request()->getMethod(), 'the method of a list');
same('https://api.example.test/v1/pets?limit=5&status=sold', (string) $server->request()->getUri(), 'the URI of a list');
same('r-1', $server->request()->getHeaderLine('X-Request-Id'), 'the header of a list');
same('application/json', $server->request()->getHeaderLine('Accept'), 'the Accept header');
same(true, $pets[0] instanceof Pet, 'the class of an item');
same('Rex', $pets[0]->name, 'the name of an item');
same(PetStatus::Sold, $pets[0]->status, 'the status of an item');

// A parameter that is not given is not sent.
$server = new FakeServer(new Response(200, [], '[]'));
same([], $server->client->pets()->getApiPets(), 'an empty list');
same('https://api.example.test/v1/pets', (string) $server->request()->getUri(), 'the URI with no query');
same(false, $server->request()->hasHeader('X-Request-Id'), 'a header that is not given');
same(false, $server->request()->hasHeader('Content-Type'), 'the content type of a request with no body');
same('', (string) $server->request()->getBody(), 'the body of a request with no body');

// A path parameter is in the path.
$server = new FakeServer(new Response(200, [], '{"id":7,"name":"Tom"}'));
$pet = $server->client->pets()->getApiPetsPetId(7);

same('https://api.example.test/v1/pets/7', (string) $server->request()->getUri(), 'the URI of one pet');
same(7, $pet->id, 'the id of one pet');
same(null, $pet->status, 'a property that the response does not have');

// A body is sent as JSON, with its content type.
$server = new FakeServer(new Response(201, [], '{"id":2,"name":"Tom"}'));
$pet = $server->client->pets()->createApiPets(new NewPet(name: 'Tom', status: PetStatus::Available));

same('POST', $server->request()->getMethod(), 'the method of a create');
same('{"name":"Tom","status":"available"}', (string) $server->request()->getBody(), 'the body of a create');
same('application/json', $server->request()->getHeaderLine('Content-Type'), 'the content type of a create');
same(2, $pet->id, 'the id of the new pet');

// A response with no body gives nothing.
$server = new FakeServer(new Response(204));
$server->client->pets()->deleteApiPetsPetId(7);

same('DELETE', $server->request()->getMethod(), 'the method of a delete');
same('https://api.example.test/v1/pets/7', (string) $server->request()->getUri(), 'the URI of a delete');

// An inline response is a class.
$server = new FakeServer(new Response(200, [], '{"total":3,"byStatus":{"sold":1}}'));
$inventory = $server->client->store()->getApiStoreInventory();

same(3, $inventory->total, 'the total of the inventory');
same(['sold' => 1], $inventory->byStatus, 'the map of the inventory');

// A status that is not 2xx is an ApiException with the decoded body.
$server = new FakeServer(new Response(404, [], '{"message":"No such pet."}'));

try {
    $server->client->pets()->getApiPetsPetId(8);
    throw new RuntimeException('A 404 did not throw.');
} catch (ApiException $error) {
    same(404, $error->statusCode, 'the status of the error');
    same(['message' => 'No such pet.'], $error->body, 'the body of the error');
    same('The API answered 404 Not Found.', $error->getMessage(), 'the message of the error');
}

// An error body that is not JSON is its text.
$server = new FakeServer(new Response(502, [], '<html>Bad gateway</html>'));

try {
    $server->client->pets()->getApiPets();
    throw new RuntimeException('A 502 did not throw.');
} catch (ApiException $error) {
    same('<html>Bad gateway</html>', $error->body, 'the text of an error that is not JSON');
}
