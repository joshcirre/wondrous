<?php

namespace Tests\Fixtures;

use App\Game\ComputerOpponent;
use App\Game\Formation;
use App\Game\GameEngine;
use App\Game\Scenarios\FirstMatch;
use App\Models\Game;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class TacticalLoss
{
    public static function frames(int $player, int $turns = 0): array
    {
        $engine = new GameEngine(static fn ($low, $high) => $high === 100 ? 30 : $low);
        $enemy = ComputerOpponent::ID;
        $opened = $engine->create($player, 'Blue');
        $opened['mode'] = 'practice';
        $joined = $engine->apply($opened, $enemy, 'join', ['id' => $enemy, 'name' => 'Red']);
        $state = FirstMatch::begin($joined);
        $state['units'] = [
            ...Formation::squad([['character_id' => 'warden', 'x' => 3, 'y' => 3, 'facing' => 'north']], $player),
            ...Formation::squad([['character_id' => 'knight', 'x' => 4, 'y' => 3, 'facing' => 'west']], $enemy),
        ];
        $state['units'][0]['hp'] = 20;
        $frames = [['scenario', $state]];
        $state = $engine->apply($state, $player, 'attack', ['unit_id' => $player.'-warden', 'target_id' => $enemy.'-knight']);
        $frames[] = ['attack', $state];
        $state = $engine->apply($state, $player, 'end_turn', []);
        $frames[] = ['end_turn', $state];
        for ($i = 0; $i < $turns; $i++) {
            $state = $engine->apply($state, $enemy, 'face', ['unit_id' => $enemy.'-knight', 'facing' => $i % 2 ? 'west' : 'south']);
            $frames[] = ['face', $state];
        }
        $state = $engine->apply($state, $enemy, 'attack', ['unit_id' => $enemy.'-knight', 'target_id' => $player.'-warden']);
        $frames[] = ['attack', $state];

        return $frames;
    }

    public static function save(User $player, int $turns = 0): Game
    {
        $frames = self::frames($player->id, $turns);
        $game = Game::create([
            'id' => (string) Str::ulid(), 'code' => strtoupper(Str::random(6)), 'name' => 'Warden practice',
            'host_id' => $player->id, 'phase' => 'finished', 'mode' => 'practice', 'ranked' => false,
            'state' => end($frames)[1], 'version' => count($frames), 'settled_at' => now(),
        ]);
        foreach ($frames as $index => [$action, $state]) {
            DB::table('game_records')->insert([
                'game_id' => $game->id, 'version' => $index + 1, 'actor_id' => $index < 3 ? $player->id : null,
                'action' => $action, 'payload' => '{}', 'state' => json_encode($state), 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        return $game;
    }
}
