<?php

namespace App\Game\Scenarios;

use App\Game\CharacterCatalog;
use App\Game\ComputerOpponent;
use App\Game\LessonCatalog;

/** The same opening for instant play and saved first matches. */
final class FirstMatch
{
    public const KEY = 'first_match';

    public static function begin(array $state): array
    {
        $hostId = $state['host_id'];
        $playerSquad = self::playerSquad();
        $computerSquad = self::computerSquad();
        $state['phase'] = 'battle';
        $state['turn_player_id'] = $hostId;
        $state['turn_number'] = 1;
        $state['ready'] = [$hostId, ComputerOpponent::ID];
        $state['draft_picks'] = [
            $hostId => array_column($playerSquad, 'character_id'),
            ComputerOpponent::ID => array_column($computerSquad, 'character_id'),
        ];
        $state['units'] = array_merge(
            self::unitsFromSquad($playerSquad, $hostId),
            self::unitsFromSquad($computerSquad, ComputerOpponent::ID),
        );
        $state['active_unit_id'] = null;
        $state['moved'] = false;
        $state['acted'] = false;
        $state['winner_id'] = null;
        $state['scenario'] = self::KEY;
        $state['lesson_step'] = 1;
        $state['events'] = [['type' => 'turn_start', 'player_id' => $hostId, 'turn_number' => 1]];
        $state['log'] = [['turn' => 1, 'text' => 'Battle begins.']];

        return LessonCatalog::advance($state);
    }

    /**
     * @param  list<array{character_id: string, x: int, y: int, facing: string}>  $squad
     * @return list<array<string, mixed>>
     */
    private static function unitsFromSquad(array $squad, int $ownerId): array
    {
        $units = [];
        foreach ($squad as $placed) {
            $c = CharacterCatalog::get($placed['character_id']);
            $units[] = [
                'id' => $ownerId.'-'.$placed['character_id'],
                'character_id' => $placed['character_id'],
                'owner_id' => $ownerId,
                'x' => $placed['x'],
                'y' => $placed['y'],
                'hp' => $c['hp'],
                'max_hp' => $c['hp'],
                'mana' => $c['mana'],
                'max_mana' => $c['mana'],
                'facing' => $placed['facing'],
                'recovery' => 0,
                'cooldown' => 0,
                'statuses' => [],
            ];
        }

        return $units;
    }

    /** Champions the computer must never field in this scenario. */
    public const EXCLUDED = ['herald', 'pyromancer', 'frostweaver', 'arcanist', 'pikeman'];

    /**
     * Host squad: the starter six standard champions (matches 1 and 2).
     * Violet Arcanist stands where the Pikeman did, so nobody here can root.
     * The Knight takes one step to reach the rear-facing computer Warden.
     *
     * @return list<array{character_id: string, x: int, y: int, facing: string}>
     */
    public static function playerSquad(): array
    {
        return [
            ['character_id' => 'arcanist', 'x' => 1, 'y' => 7, 'facing' => 'north'],
            ['character_id' => 'warden', 'x' => 2, 'y' => 7, 'facing' => 'north'],
            ['character_id' => 'knight', 'x' => 3, 'y' => 5, 'facing' => 'north'],
            ['character_id' => 'ranger', 'x' => 4, 'y' => 7, 'facing' => 'north'],
            ['character_id' => 'cleric', 'x' => 5, 'y' => 7, 'facing' => 'north'],
            ['character_id' => 'rogue', 'x' => 6, 'y' => 6, 'facing' => 'north'],
        ];
    }

    /**
     * Computer squad: no aura, burn, root or Arcane Lance.
     *
     * @return list<array{character_id: string, x: int, y: int, facing: string}>
     */
    public static function computerSquad(): array
    {
        return [
            ['character_id' => 'ranger', 'x' => 1, 'y' => 1, 'facing' => 'south'],
            ['character_id' => 'druid', 'x' => 2, 'y' => 1, 'facing' => 'south'],
            ['character_id' => 'warden', 'x' => 3, 'y' => 3, 'facing' => 'north'],
            ['character_id' => 'cleric', 'x' => 4, 'y' => 1, 'facing' => 'south'],
            ['character_id' => 'rogue', 'x' => 5, 'y' => 1, 'facing' => 'south'],
            ['character_id' => 'knight', 'x' => 6, 'y' => 3, 'facing' => 'south'],
        ];
    }

    /**
     * Turn 3 sets up a basic rear attack. Turn 4 introduces Arcane Lance.
     * A miss can introduce a paid follow-up special earlier.
     *
     * @return array<int, list<array{type: string, character_id: string, x?: int, y?: int}>>
     */
    public static function playerScript(): array
    {
        return [
            3 => [
                ['type' => 'move', 'character_id' => 'rogue', 'x' => 6, 'y' => 4],
                ['type' => 'attack', 'character_id' => 'rogue'],
            ],
        ];
    }

    /**
     * Scripted computer commands for its first three turns, still applied through the engine.
     * Turn 1 retreats the wounded Warden. After a Shield Bash, advance the
     * Ranger instead, keeping the Rogue's upcoming flank intact.
     * Turn 2 turns the Knight's back toward the player's Rogue.
     * Turn 3 steps the Druid home.
     *
     * @return array<int, list<array{type: string, character_id: string, x?: int, y?: int, facing?: string}>>
     */
    public static function computerScript(bool $wardenStunned = false): array
    {
        return [
            1 => [
                $wardenStunned ? ['type' => 'move', 'character_id' => 'ranger', 'x' => 1, 'y' => 2]
                    : ['type' => 'move', 'character_id' => 'warden', 'x' => 4, 'y' => 3],
            ],
            2 => [
                ['type' => 'face', 'character_id' => 'knight', 'facing' => 'north'],
            ],
            3 => [
                ['type' => 'move', 'character_id' => 'druid', 'x' => 2, 'y' => 0],
            ],
        ];
    }
}
