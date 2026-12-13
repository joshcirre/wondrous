<?php

namespace Tests\Feature;

use App\Game\Tactics\Challenges;
use App\Game\Tactics\LossLesson;
use App\Game\Tactics\TurnHistory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\Fixtures\TacticalLoss;
use Tests\TestCase;

class TacticsTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_and_players_can_try_six_closed_positions_without_a_match_or_reward(): void
    {
        $this->withoutVite();
        $this->get('/tactics')->assertInertia(fn (AssertableInertia $page) => $page
            ->component('Tactics')->has('challenges', 6)->where('challenges.4.experimental', true));
        $answers = ['D5', 'east', 'C5', 'C3', 'D5', 'D2'];
        foreach ((new Challenges)->all() as $i => $lesson) {
            $choices = collect($lesson['choices']);
            self::assertSame([$answers[$i]], $choices->where('solved', true)->pluck('key')->all());
            self::assertGreaterThan(0, $choices->where('solved', false)->count());
            self::assertArrayNotHasKey('offers', $lesson);
            self::assertArrayNotHasKey('reward_candidates', $lesson);
            foreach ($choices as $choice) {
                $occupied = collect($choice['units'])->where('hp', '>', 0)->map(fn ($unit) => $unit['x'].','.$unit['y']);
                self::assertCount($occupied->count(), $occupied->unique());
            }
        }
        $this->assertDatabaseCount('games', 0);
        $this->assertDatabaseCount('game_records', 0);
        $this->assertDatabaseCount('reward_transactions', 0);
    }

    public function test_saved_lesson_uses_the_recorded_roll_beyond_the_last_96_frames_and_never_mutates_history(): void
    {
        $player = User::factory()->create();
        // Compare stored projections on both sides. MySQL normalizes JSON object keys on write.
        $game = TacticalLoss::save($player, 104)->refresh();
        $url = '/games/'.$game->code.'/lesson';
        $this->getJson($url)->assertUnauthorized();
        $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
        $response = $this->actingAs($player)->getJson($url)->assertOk()
            ->assertJsonPath('lesson.kind', 'face')->assertJsonPath('lesson.turn', 1)
            ->assertJsonPath('lesson.original.turn', 2)->assertJsonPath('lesson.original.events.0.roll.block_roll', 30)
            ->assertJsonPath('lesson.original.events.1.type', 'death');
        self::assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $lesson = $response->json('lesson');
        $choices = collect($lesson['choices'])->keyBy('key');
        self::assertTrue($choices['east']['solved']);
        self::assertFalse($choices['north']['solved']);
        self::assertSame(20, $choices['east']['units'][0]['hp']);
        self::assertSame(0, $choices['north']['units'][0]['hp']);
        self::assertSame($lesson, $this->getJson($url)->json('lesson'));
        self::assertSame($game->state, $game->fresh()->state);
        $this->assertDatabaseCount('game_records', 108);
        $this->assertDatabaseCount('reward_transactions', 0);
        DB::table('game_records')->where('game_id', $game->id)->where('version', 107)->delete();
        $this->getJson($url)->assertOk()->assertJsonPath('lesson', null);
        $game->update(['phase' => 'battle']);
        $this->getJson($url)->assertForbidden();
        $game->update(['phase' => 'finished', 'state' => array_replace($game->state, ['winner_id' => $player->id])]);
        $this->getJson($url)->assertForbidden();
    }

    public function test_guest_lesson_is_private_and_disappears_on_restart(): void
    {
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
        $board = $this->getJson('/practice/state')->json('game');
        $url = '/practice/lesson?id='.$board['id'];
        $this->getJson($url)->assertForbidden();
        $this->getJson('/practice/lesson?id=another')->assertNotFound();
        $key = 'practice:'.hash('sha256', session()->getId());
        $cache = Cache::get($key);
        $cache['history'] = [];
        $before = null;
        foreach (TacticalLoss::frames(1) as [, $after]) {
            if ($before) {
                TurnHistory::record($cache['history'], 1, $before, $after);
            }
            $before = $after;
        }
        $cache['state'] = $after;
        Cache::put($key, $cache, 60);
        $this->getJson('/practice/state')->assertJsonMissingPath('game.history')->assertJsonMissingPath('game.state.history');
        $this->getJson($url)->assertOk()->assertJsonPath('lesson.kind', 'face')->assertJsonMissingPath('lesson.original.players');
        $this->postJson('/practice/actions', ['id' => $board['id'], 'version' => $board['version'], 'type' => 'restart'])->assertOk();
        $this->getJson($url)->assertNotFound();
    }

    public function test_no_claim_is_made_when_changing_direction_cannot_change_the_recorded_outcome(): void
    {
        $frames = TacticalLoss::frames(1);
        $history = [];
        $after = $frames[3][1];
        $after['events'][0]['roll']['block_roll'] = 100;
        TurnHistory::capture($history, 1, $frames[0][1], $frames[1][1], $frames[2][1], $after);
        $lesson = (new LossLesson)->find($history);
        self::assertNotSame('face', $lesson['kind'] ?? null);
    }
}
