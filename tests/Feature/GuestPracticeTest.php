<?php

namespace Tests\Feature;

use App\Game\GameEngine;
use App\Models\Game;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class GuestPracticeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
    }

    private function play(array $game, string $type, array $payload = [])
    {
        return $this->postJson('/practice/actions', [
            'id' => $game['id'], 'type' => $type, 'version' => $game['version'],
        ] + $payload);
    }

    public function test_visitors_land_in_a_real_private_match_and_receive_the_whole_reply(): void
    {
        $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Game')->where('game.state.phase', 'battle')
            ->where('game.state.scenario', 'first_match')->has('game.state.units', 12)
            ->where('auth.user', null));
        $this->get('/login')->assertInertia(fn (AssertableInertia $page) => $page->component('Auth'));
        $opening = $this->getJson('/practice/state')->assertOk()->json('game');
        $this->play($opening, 'draft')->assertUnprocessable();
        $this->play($opening, 'move', ['unit_id' => ['1-knight'], 'x' => 3, 'y' => 4])->assertUnprocessable();
        $this->play($opening, 'move', ['unit_id' => '1-knight', 'x' => 8, 'y' => 4])->assertUnprocessable();
        $this->play($opening, 'move', ['unit_id' => '-1-knight', 'x' => 6, 'y' => 4])->assertUnprocessable();
        $this->play($opening, 'skill', ['unit_id' => '1-arcanist', 'target_id' => '-1-warden'])->assertUnprocessable();
        $moved = $this->play($opening, 'move', ['unit_id' => '1-knight', 'x' => 3, 'y' => 4])->assertOk()->json('game');
        $this->play($opening, 'end_turn')->assertConflict();
        $this->getJson('/practice/state')->assertJsonPath('game.state.active_unit_id', '1-knight');
        $shot = $this->play($moved, 'attack', ['unit_id' => '1-knight', 'target_id' => '-1-warden'])->assertOk()->json('game');
        $this->play($shot, 'undo_move', ['unit_id' => '1-knight'])->assertUnprocessable();
        $next = $this->play($shot, 'end_turn')->assertOk()->json('game');
        self::assertSame(['turn_start', 'move', 'turn_start'], array_column($next['state']['events'], 'type'));
        self::assertSame(3, $next['state']['turn_number']);
        self::assertSame('recovering', $next['options']['units']['1-knight']['reason_code']);
        self::assertSame(2, $next['lesson']['step']);
        $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page->where('game.version', $next['version']));
        $end = $this->play($next, 'resign')->assertOk()->assertJsonPath('game.state.phase', 'finished')->json('game');
        $restart = $this->play($end, 'restart')->assertOk()->assertJsonPath('game.version', 1)->json('game');
        self::assertNotSame($opening['id'], $restart['id']);
        $this->play($opening, 'end_turn')->assertConflict();
        self::assertSame(0, User::count());
        self::assertSame(0, Game::count());
        $this->assertDatabaseCount('game_records', 0);
        $this->assertDatabaseCount('reward_transactions', 0);
    }

    public function test_movement_can_be_reconsidered_before_combat_without_a_reroll(): void
    {
        $opening = $this->getJson('/practice/state')->json('game');
        $knight = ['unit_id' => '1-knight'];
        $this->play($opening, 'undo_move', $knight)->assertUnprocessable();
        $game = $this->play($opening, 'move', $knight + ['x' => 1, 'y' => 5])->assertOk()->json('game');
        $this->play($game, 'undo_move', ['unit_id' => '1-ranger'])->assertUnprocessable();
        $undo = $this->play($game, 'undo_move', $knight)->assertOk()->json('game');
        self::assertSame($opening['state']['units'], $undo['state']['units']);
        self::assertNull($undo['state']['active_unit_id']);
        self::assertFalse($undo['state']['moved']);
        self::assertSame([[1, 5], [2, 5], [3, 5]], $undo['state']['events'][0]['path']);
        self::assertSame('north', $undo['state']['events'][0]['facing']);
        $this->play($undo, 'move', ['unit_id' => '1-ranger', 'x' => 4, 'y' => 6])->assertOk();
    }

    public function test_facing_and_handoff_are_a_single_versioned_command(): void
    {
        $opening = $this->getJson('/practice/state')->json('game');
        $knight = ['unit_id' => '1-knight'];
        $guard = $knight + ['facing' => 'east'];
        $move = $this->play($opening, 'move', $knight + ['x' => 1, 'y' => 5])->assertOk()->json('game');
        $this->play($move, 'end_turn', $knight + ['facing' => 'up'])->assertUnprocessable();
        $this->play($move, 'end_turn', ['unit_id' => '1-ranger', 'facing' => 'east'])->assertUnprocessable();
        $next = $this->play($move, 'end_turn', $guard)->assertOk()->json('game');
        self::assertSame($move['version'] + 1, $next['version']);
        self::assertSame('face', $next['state']['events'][0]['type']);
        self::assertSame('west', $next['state']['events'][0]['from']);
        self::assertSame('east', $next['state']['events'][0]['to']);
        self::assertSame('turn_start', $next['state']['events'][1]['type']);
        $this->play($move, 'end_turn', $guard)->assertConflict();
        $fresh = $this->getJson('/practice/state')->json('game');
        self::assertSame($next['version'], $fresh['version']);
        self::assertSame('east', collect($fresh['state']['units'])->firstWhere('id', '1-knight')['facing']);
    }

    public function test_a_side_block_changes_the_saved_direction_without_unlocking_a_follow_up(): void
    {
        $this->app->instance(GameEngine::class, new GameEngine(fn ($min, $max) => $min));
        $opening = $this->getJson('/practice/state')->assertOk()->json('game');
        $knight = ['unit_id' => '1-knight'];
        $moved = $this->play($opening, 'move', $knight + ['x' => 4, 'y' => 3])->assertOk()->json('game');
        $option = $moved['options']['units']['1-knight']['attack'][0];
        self::assertSame('side', $option['block_side']);
        self::assertSame(20, $option['block_chance']);
        self::assertSame(76, $option['land_chance']);
        $strike = $knight + ['target_id' => '-1-warden'];
        $blocked = $this->play($moved, 'attack', $strike)->assertOk()->json('game');
        self::assertSame('block', $blocked['state']['last_action']['outcome']);
        self::assertSame('east', $blocked['state']['events'][0]['target_facing']);
        self::assertFalse($blocked['options']['cues']['skill_strip']);
        $this->play($blocked, 'skill', $strike)->assertUnprocessable();
        $saved = $this->getJson('/practice/state')->assertOk()->json('game');
        self::assertSame('east', collect($saved['state']['units'])->firstWhere('id', '-1-warden')['facing']);
    }

    public function test_miss_offers_a_single_guaranteed_special_even_during_the_first_lesson(): void
    {
        $this->app->instance(GameEngine::class, new GameEngine(fn ($min, $max) => $max));
        $game = $this->getJson('/practice/state')->json('game');
        $knight = ['unit_id' => '1-knight', 'target_id' => '-1-warden'];
        $game = $this->play($game, 'move', $knight + ['x' => 4, 'y' => 3])->assertOk()->json('game');
        $miss = $this->play($game, 'attack', $knight)->assertOk()->json('game');
        self::assertSame('miss', $miss['state']['last_action']['outcome']);
        self::assertTrue($miss['options']['cues']['skill_strip']);
        self::assertTrue($miss['options']['units']['1-knight']['skill']['usable']);
        self::assertEmpty($miss['options']['units']['1-knight']['attack']);
        $this->play($miss, 'attack', $knight)->assertUnprocessable();
        $this->play($miss, 'skill', ['unit_id' => '1-arcanist', 'target_id' => '-1-warden'])->assertUnprocessable();
        $turned = $this->play($miss, 'face', $knight + ['facing' => 'west'])->assertOk()->json('game');
        $bash = $this->play($turned, 'skill', $knight)->assertOk()->json('game');
        self::assertSame('Shield Bash', $bash['state']['last_action']['skill']);
        self::assertTrue($bash['state']['last_action']['follow_up']);
        self::assertSame(30, collect($bash['state']['units'])->firstWhere('id', '1-knight')['mana']);
        self::assertSame(117, collect($bash['state']['units'])->firstWhere('id', '-1-warden')['hp']);
        $this->play($bash, 'skill', $knight)->assertUnprocessable();
        $reply = $this->play($bash, 'end_turn')->assertOk()->assertJsonMissingPath('game.state.last_action')->json('game');
        self::assertSame('-1-ranger', $reply['state']['previous_turn']['unit_id']);
        self::assertTrue($reply['state']['previous_turn']['moved']);
        self::assertSame(['turn_start', 'move', 'status_tick', 'turn_start'], array_column($reply['state']['events'], 'type'));
        self::assertSame(2, collect($reply['state']['units'])->firstWhere('id', '-1-ranger')['y']);
        self::assertTrue($reply['options']['units']['1-rogue']['can_activate']);
    }

    public function test_separate_sessions_cannot_read_or_change_each_others_board(): void
    {
        $opening = $this->getJson('/practice/state')->assertOk()->json('game');
        $moved = $this->play($opening, 'move', ['unit_id' => '1-knight', 'x' => 3, 'y' => 4])->assertOk()->json('game');
        $other = str_repeat('b', 40);
        $this->withCookie(config('session.cookie'), $other);
        $second = $this->getJson('/practice/state')->assertOk()->json('game');
        self::assertNotSame($moved['id'], $second['id']);
        self::assertSame(1, $second['version']);
        self::assertFalse($second['state']['moved']);
        $this->play($opening, 'restart')->assertConflict();
        $this->getJson('/practice/state')->assertJsonPath('game.id', $second['id']);
    }
}
