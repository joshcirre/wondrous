<?php

namespace App\Game\Tactics;

use App\Game\CharacterCatalog;

/** A closed set of private practice lines. Only board pieces and animation cues leave the server. */
final class Lesson
{
    public static function square(array $u): string
    {
        return chr(65 + $u['x']).(8 - $u['y']);
    }

    public static function name(array $u): string
    {
        $parts = explode(' ', CharacterCatalog::get($u['character_id'])['name']);

        return end($parts);
    }

    public static function position(array $state, string $piece, string $focus, string $kind, string $title, string $prompt, string $hint, array $choices): array
    {
        return [
            'turn' => $state['turn_number'], 'viewer' => $state['turn_player_id'], 'host' => $state['host_id'],
            'units' => $state['units'], 'piece' => $piece, 'focus' => $focus, 'kind' => $kind,
            'title' => $title, 'prompt' => $prompt, 'hint' => $hint, 'choices' => $choices,
        ];
    }

    public static function choice(string $key, bool $solved, string $title, string $detail, array $after, ?array $events = null): array
    {
        return [
            'key' => $key, 'solved' => $solved, 'title' => $title, 'detail' => $detail,
            'units' => $after['units'], 'events' => $events ?? $after['events'],
        ];
    }

    /** Pick one solution and up to two near misses, sorted by square so order gives nothing away. */
    public static function shortlist(array $choices): array
    {
        $good = array_filter($choices, fn ($choice) => $choice['solved']);
        $bad = array_filter($choices, fn ($choice) => ! $choice['solved']);
        if (! $good || ! $bad) {
            return [];
        }
        $result = [reset($good), ...array_slice($bad, 0, 2)];
        usort($result, fn ($a, $b) => $a['key'] <=> $b['key']);

        return $result;
    }
}
