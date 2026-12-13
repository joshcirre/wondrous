<?php

namespace App\Game;

/** The draft contains only choices. Add the fixed pair when the pieces take the board. */
final class Formation
{
    public static function hasFootmen(array $state): bool
    {
        // Lobbies, drafts and replays created before Footmen have six picks.
        return $state['rules']['footmen'] ?? false;
    }

    public static function picks(array $state): int
    {
        return self::hasFootmen($state) ? 4 : 6;
    }

    public static function deploy(array $state): array
    {
        $footmen = self::hasFootmen($state);
        $units = [];
        foreach ($state['players'] as $player) {
            $owner = $player['id'];
            $host = $owner === $state['host_id'];
            $facing = $host ? 'north' : 'south';
            $line = [];
            foreach ($state['draft_picks'][$owner] as $n => $champion) {
                $line[] = ['character_id' => $champion, 'x' => $n + ($footmen ? 2 : 1), 'y' => $host ? 7 : 0, 'facing' => $facing];
            }
            if ($footmen) {
                foreach ([3, 4] as $x) {
                    $line[] = ['character_id' => 'footman', 'x' => $x, 'y' => $host ? 6 : 1, 'facing' => $facing];
                }
            }
            array_push($units, ...self::squad($line, $owner));
        }

        return $units;
    }

    /** @param list<array{character_id: string, x: int, y: int, facing: string}> $placements */
    public static function squad(array $placements, int $owner): array
    {
        $units = [];
        $soldier = 0;
        foreach ($placements as $placement) {
            $kind = $placement['character_id'];
            $stats = CharacterCatalog::get($kind);
            // Instance IDs stay fixed across swaps, captures, rollback and replays.
            $id = $owner.'-'.$kind.($kind === 'footman' ? '-'.(++$soldier) : '');
            $units[] = [
                'id' => $id, 'owner_id' => $owner, ...$placement,
                'hp' => $stats['hp'], 'max_hp' => $stats['hp'],
                'mana' => $stats['mana'], 'max_mana' => $stats['mana'],
                'recovery' => 0, 'cooldown' => 0, 'statuses' => [],
            ];
        }

        return $units;
    }
}
