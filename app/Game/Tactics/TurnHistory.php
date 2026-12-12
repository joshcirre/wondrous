<?php

namespace App\Game\Tactics;

/** Keep at most one practice position per fallen champion. Guest history lives only in the session cache. */
final class TurnHistory
{
    private const FIELDS = [
        'turn_number', 'phase', 'units', 'host_id', 'turn_player_id', 'players', 'active_unit_id',
        'moved', 'acted', 'guard', 'rules', 'last_action', 'scenario', 'reduced_board', 'mode',
    ];

    private static function snapshot(array $state): array
    {
        return array_intersect_key($state, array_flip(self::FIELDS)) + ['log' => [], 'winner_id' => null];
    }

    public static function record(array &$history, int $viewer, array $before, array $after): void
    {
        if (($before['phase'] ?? null) !== 'battle') {
            return;
        }

        if ($before['turn_player_id'] === $viewer) {
            if ($before['active_unit_id'] === null && ! $before['moved'] && ! $before['acted']) {
                $history['start'] = self::snapshot($before);
            }
            if ($after['phase'] === 'battle' && $after['turn_player_id'] !== $viewer) {
                $history['handoff'] = self::snapshot($before);
            }

            return;
        }

        self::capture($history, $viewer, $history['start'] ?? [], $history['handoff'] ?? [], $before, $after);
    }

    public static function capture(array &$history, int $viewer, array $start, array $handoff, array $before, array $after): void
    {
        // Only immediate defeats with a real preceding turn belong in this lesson.
        $previous = $before['turn_number'] - 1;
        if (($start['turn_number'] ?? null) !== $previous || ($handoff['turn_number'] ?? null) !== $previous
            || $start['turn_player_id'] !== $viewer || $handoff['turn_player_id'] !== $viewer
            || $before['turn_player_id'] === $viewer || $before['turn_number'] !== $after['turn_number']
            || $before['phase'] !== 'battle' || $start['phase'] !== 'battle' || $handoff['phase'] !== 'battle') {
            return;
        }
        $events = $after['events'] ?? [];
        $strike = $events[0] ?? null;
        if (! in_array($strike['type'] ?? null, ['attack', 'skill'], true)) {
            return;
        }
        foreach ($events as $event) {
            if ($event['type'] === 'death' && $event['owner_id'] === $viewer) {
                $history['losses'][] = [
                    'start' => self::snapshot($start), 'handoff' => self::snapshot($handoff),
                    'before' => self::snapshot($before), 'after' => $after['units'],
                    'events' => [$strike, $event], 'victim' => $event['unit_id'],
                ];
                break;
            }
        }
    }
}
