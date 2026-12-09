<?php

// Reads the JSON of the forms fixture into its generated classes and
// writes it back. `checkPhp` runs this file after it loaded each
// generated file.

declare(strict_types=1);

use Acme\Shop\Model\Bag;
use Acme\Shop\Model\Cat;
use Acme\Shop\Model\Codes;
use Acme\Shop\Model\Dog;
use Acme\Shop\Model\Level;
use Acme\Shop\Model\Open;
use Acme\Shop\Model\Preferences;
use Acme\Shop\Model\Ratings;
use Acme\Shop\Model\Settings;
use Acme\Shop\Model\SettingsPropertiesMode;
use Acme\Shop\Model\SettingsPropertiesSizesItems;

function same(mixed $expected, mixed $actual, string $what): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($what . ': ' . var_export($actual, true) . ' is not ' . var_export($expected, true));
    }
}

/**
 * The JSON that the class writes for the JSON that it read.
 *
 * @param class-string $class
 */
function roundTrip(string $class, string $json): string
{
    return json_encode($class::from(json_decode($json, true, flags: JSON_THROW_ON_ERROR)), JSON_THROW_ON_ERROR);
}

$json = '{"flags":{"a":true},"level":2,"nickname":null,"mode":"dark","sizes":[1,2],"reference":7,'
    . '"pet":{"kind":"hound","trained":true},"pets":[{"kind":"cat","lives":9},{"kind":"hound"}],'
    . '"either":{"kind":"x"},"home":{"kind":"cat"},"tree":[[],[[]]],"ring":[[[]]],"extra":5,"7":6}';

$settings = Settings::from(json_decode($json, true, flags: JSON_THROW_ON_ERROR));

same(Level::Value2, $settings->level, 'an integer enum');
same(SettingsPropertiesMode::Dark, $settings->mode, 'an inline enum');
same([SettingsPropertiesSizesItems::Value1, SettingsPropertiesSizesItems::Value2], $settings->sizes, 'a list of an inline enum');
same(7, $settings->reference, 'a union of scalars');
same(true, $settings->pet instanceof Dog && $settings->pet->trained === true, 'a member of a union with a discriminator');
same(true, $settings->pets[0] instanceof Cat && $settings->pets[1] instanceof Dog, 'a list of a union');
same(true, array_is_list($settings->pets), 'a list is a list');
same(['kind' => 'x'], $settings->either, 'a union with no discriminator');
same(true, $settings->home instanceof Cat, 'a component that is only a $ref');
same(['extra' => 5, 7 => 6], $settings->additionalProperties, 'the keys that are not declared properties');

// Each key comes back, the ones that are not declared and the one that is a number too.
same($json, json_encode($settings, JSON_THROW_ON_ERROR), 'the JSON of the settings');

// An empty map, and a class with no value to write, are `{}` and not `[]`.
same('{"flags":{},"level":1,"nickname":"n"}', roundTrip(Settings::class, '{"flags":{},"level":1,"nickname":"n"}'), 'an empty map');
same('{}', json_encode(new Preferences(), JSON_THROW_ON_ERROR), 'a class with no value');
same('{"theme":"dark"}', roundTrip(Preferences::class, '{"theme":"dark"}'), 'a class with one value');

same('{"id":"a","x":[1,"two"],"y":null}', roundTrip(Open::class, '{"id":"a","x":[1,"two"],"y":null}'), 'other keys of any value');

$bag = Bag::from(json_decode('{"additionalProperties":"p","tom":{"kind":"cat","lives":3}}', true));

same('p', $bag->additionalProperties, 'a declared property with the name of the rest');
same(3, $bag->additionalProperties2['tom']->lives, 'another key that is a class');
same('{"additionalProperties":"p","tom":{"kind":"cat","lives":3}}', json_encode($bag, JSON_THROW_ON_ERROR), 'the JSON of the bag');

// A property whose name is a number keeps its key, when it can be absent too.
same('{"label":"x","1":3,"5":9}', roundTrip(Ratings::class, '{"label":"x","1":3,"5":9}'), 'optional properties that are numbers');
same('{"label":"x","5":9}', roundTrip(Ratings::class, '{"label":"x","5":9}'), 'an absent property that is a number');
same('{"200":"ok","404":"nf","500":"err"}', roundTrip(Codes::class, '{"200":"ok","404":"nf","500":"err"}'), 'numbers with other keys');

// A value of the discriminator that no member has is an exception, and not an error of PHP.
try {
    Settings::from(['flags' => [], 'level' => 1, 'nickname' => null, 'pet' => ['kind' => 'fish']]);
    throw new RuntimeException('An unknown member was read');
} catch (UnexpectedValueException) {
}

// A value that the enum has no case for.
try {
    Settings::from(['flags' => [], 'level' => 5, 'nickname' => null]);
    throw new RuntimeException('A value that the enum does not have was read');
} catch (ValueError) {
}
