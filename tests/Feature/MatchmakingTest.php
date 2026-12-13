<?php

namespace Tests\Feature;

use App\Game\Elo;
use App\Models\Game;
use App\Models\User;
use App\Services\Matchmaker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class MatchmakingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(now()->startOfSecond());
        $this->withoutVite();
    }

    private function player(int $rating = 1000): User
    {
        $user = User::factory()->create(['rating' => $rating, 'collection' => ['druid'], 'loadout' => ['druid']]);
        $this->ensureProgressionUnlocked($user);

        return $user;
    }

    private function search(User $user, string $pool = 'ranked', ?string $code = null): array
    {
        return $this->actingAs($user)->postJson('/matchmaking', compact('pool', 'code'))->assertOk()->json();
    }

    private function update(User $user, array $ticket, string $action = 'pulse'): array
    {
        return $this->actingAs($user)->postJson('/matchmaking/update', [
            'id' => $ticket['id'], 'action' => $action, 'proposal' => $ticket['proposal'],
        ])->assertOk()->json();
    }

    private function pair(User $a, User $b, string $pool = 'ranked'): Game
    {
        $first = $this->search($a, $pool);
        $second = $this->search($b, $pool);
        self::assertSame('ready', $second['status']);
        $first = $this->update($a, $first);
        self::assertSame($second['proposal'], $first['proposal']);
        self::assertSame('accepted', $this->update($a, $first, 'accept')['status']);
        $result = $this->update($b, $second, 'accept');
        self::assertSame('matched', $result['status']);
        self::assertSame($result, $this->update($a, $first, 'accept'));
        self::assertSame($result, $this->update($b, $second, 'cancel'));

        return Game::where('code', $result['code'])->firstOrFail();
    }

    private function act(Game $game, int $actor, string $type, array $payload = []): void
    {
        $this->actingAs(User::findOrFail($actor))->postJson('/games/'.$game->code.'/actions', [
            'type' => $type, 'version' => $game->version,
        ] + $payload)->assertOk();
        $game->refresh();
    }

    private function draft(Game $game, int $perPlayer = 6): void
    {
        for ($i = 0; $i < $perPlayer * 2; $i++) {
            $id = $game->state['turn_player_id'];
            $this->act($game, $id, 'draft', ['character_id' => $game->state['offers'][$id][0]]);
        }
        self::assertSame('deployment', $game->phase);
        foreach ($game->state['draft_picks'] as $owner => $choices) {
            self::assertCount($perPlayer, array_unique($choices));
            $own = $game->visibleTo($owner)['state']['units'];
            self::assertCount(6, $own);
            self::assertCount(6 - $perPlayer, array_filter($own, fn ($u) => $u['character_id'] === 'footman'));
        }
    }

    public function test_private_invitations_cannot_bypass_the_ranked_pool_or_reveal_a_code(): void
    {
        $a = $this->player();
        $b = User::factory()->create();
        $this->postJson('/matchmaking', ['pool' => 'casual'])->assertUnauthorized();
        $this->actingAs($b)->postJson('/matchmaking', ['pool' => 'ranked'])->assertUnprocessable();
        $this->actingAs($a)->postJson('/games', ['name' => 'Private', 'ranked' => true])->assertUnprocessable();
        $this->actingAs($a)->postJson('/matchmaking', ['pool' => 'unknown'])->assertUnprocessable();
        $ticket = $this->search($a);
        self::assertSame($ticket, $this->search($a));
        $this->postJson('/games', ['name' => 'Competing', 'ranked' => false])->assertUnprocessable();
        $this->actingAs($b)->get('/')->assertInertia(fn (AssertableInertia $page) => $page->missing('games')->where('ticket', null));
        $code = $this->postJson('/games', ['name' => 'Private', 'ranked' => false])->assertCreated()->json('code');
        $this->postJson('/matchmaking', ['pool' => 'casual'])->assertUnprocessable();
        $this->actingAs($a)->get('/')->assertInertia(fn (AssertableInertia $page) => $page->missing('games')->where('ticket.id', $ticket['id']));
        $this->postJson('/games/'.$code.'/actions', ['type' => 'join', 'version' => 1])->assertUnprocessable();
        self::assertSame('idle', $this->update($a, $ticket, 'cancel')['status']);
        $this->postJson('/games/'.$code.'/actions', ['type' => 'join', 'version' => 1])->assertOk();
        $this->assertDatabaseCount('match_tickets', 0);
    }

    public function test_signing_out_releases_the_other_player_but_never_resigns_a_committed_game(): void
    {
        [$a, $b] = [$this->player(), $this->player()];
        $first = $this->search($a);
        $second = $this->search($b);
        $this->update($b, $second, 'accept');
        $this->travel(4)->seconds();
        $this->actingAs($a)->post('/logout')->assertRedirect('/');
        $this->assertGuest();
        $this->assertDatabaseMissing('match_tickets', ['id' => $first['id']]);
        $back = $this->update($b, $second);
        self::assertSame('waiting', $back['status']);
        self::assertSame(4, $back['waited']);
        $game = $this->pair($b, $a);
        $this->actingAs($a)->post('/logout')->assertRedirect('/');
        self::assertSame('draft', $game->fresh()->phase);
        $this->assertDatabaseCount('reward_transactions', 0);
    }

    public function test_private_rematch_preserves_untimed_play_and_can_resume_after_a_lost_response(): void
    {
        [$a, $b] = [$this->player(), $this->player()];
        $code = $this->actingAs($a)->postJson('/games', ['name' => 'Letters from home', 'ranked' => false])
            ->assertCreated()->json('code');
        $original = Game::where('code', $code)->firstOrFail();
        $this->act($original, $b->id, 'join');
        $this->act($original, $a->id, 'resign');
        $ticket = $this->search($a, 'rematch', $code);
        $new = $this->search($b, 'rematch', $code);
        self::assertSame('matched', $new['status']);
        self::assertSame($new, $this->update($a, $ticket));
        $this->actingAs($a)->getJson('/matchmaking')->assertExactJson($new);
        $next = Game::where('code', $new['code'])->firstOrFail();
        self::assertNull($next->turn_due_at);
        self::assertTrue($next->reduced_board);
        self::assertArrayNotHasKey('matchmaking', $next->state);
        $this->travel(2)->days();
        $this->getJson('/games/'.$next->code.'/state')->assertOk()->assertJsonPath('game.state.phase', 'draft');
    }

    public function test_match_events_expose_neither_private_drafts_nor_the_other_formation(): void
    {
        $events = [
            ['type' => 'move', 'owner_id' => 22],
            ['type' => 'move', 'owner_id' => 11, 'offers' => ['rogue'], 'pool' => ['warden'],
                'loadouts' => ['druid'], 'reward_candidates' => ['frostweaver']],
            null,
        ];
        $state = ['phase' => 'deployment', 'players' => [['id' => 11], ['id' => 22]]];
        self::assertSame([['type' => 'move', 'owner_id' => 11]], Game::visibleEvents($events, 11, $state));
        self::assertSame([['type' => 'move', 'owner_id' => 22]], Game::visibleEvents($events, 22, $state));
    }

    public function test_approval_is_blind_idempotent_and_tied_to_this_pairing(): void
    {
        [$a, $b, $c] = [$this->player(), $this->player(), $this->player()];
        $ta = $this->search($a);
        $tb = $this->search($b);
        self::assertSame(20, $tb['remaining']);
        self::assertSame(['id', 'pool', 'status', 'waited', 'range', 'proposal', 'remaining'], array_keys($tb));
        $ta = $this->update($a, $ta);
        self::assertSame('accepted', $this->update($a, $ta, 'accept')['status']);
        self::assertSame('accepted', $this->update($a, $ta, 'accept')['status']);
        self::assertSame('idle', $this->update($c, $ta, 'cancel')['status']);
        $this->travel(8)->seconds();
        self::assertSame('idle', $this->update($b, $tb, 'cancel')['status']);
        $again = $this->update($a, $ta);
        self::assertSame(8, $again['waited']);
        self::assertSame('waiting', $again['status']);
        $tc = $this->search($c);
        $stale = $this->update($a, $ta, 'accept');
        self::assertSame('ready', $stale['status']);
        self::assertNotSame($ta['proposal'], $stale['proposal']);
        self::assertSame($stale, $this->update($a, $ta, 'cancel'));
        self::assertSame('accepted', $this->update($c, $tc, 'accept')['status']);
        self::assertSame(0, Game::where('mode', 'multiplayer')->count());
        self::assertSame(1000, $a->fresh()->rating);
        self::assertSame('idle', $this->update($a, $stale, 'cancel')['status']);
        $fresh = $this->search($a);
        self::assertNotSame($stale['id'], $fresh['id']);
        self::assertSame($fresh['id'], $this->update($a, $stale, 'cancel')['id']);
    }

    public function test_casual_expands_after_thirty_seconds_on_both_sides_and_a_duplicate_acceptance_cannot_start_a_second_match(): void
    {
        [$a, $b] = [$this->player(1000), $this->player(1420)];
        $first = $this->search($a, 'casual');
        $this->travel(10)->seconds();
        $second = $this->search($b, 'casual');
        self::assertSame('waiting', $second['status']);
        for ($i = 0; $i < 3; $i++) {
            $this->update($a, $first);
            $this->update($b, $second);
            $this->travel(10)->seconds();
        }
        self::assertSame('waiting', $this->actingAs($b)->getJson('/matchmaking')->json('status'));
        $first = $this->update($a, $first);
        $second = $this->update($b, $second);
        self::assertNull($first['range']);
        self::assertSame('ready', $first['status']);
        $this->update($a, $first, 'accept');
        $created = $this->update($b, $second, 'accept');
        self::assertSame($created, $this->update($a, $first, 'accept'));
        self::assertSame($created, $this->actingAs($a)->getJson('/matchmaking')->json());
        self::assertSame(1, Game::where('phase', 'draft')->count());
    }

    public function test_matching_uses_the_closest_eligible_elo_and_both_search_windows(): void
    {
        $a = $this->player(1000);
        $b = $this->player(1120);
        $c = $this->player(1070);
        $ta = $this->search($a);
        $this->travel(15)->seconds();
        self::assertSame(150, $this->update($a, $ta)['range']);
        $tb = $this->search($b);
        self::assertSame('waiting', $tb['status']);
        $tc = $this->search($c);
        self::assertSame($tc['proposal'], $this->update($b, $tb)['proposal']);
        self::assertSame('waiting', $this->update($a, $ta)['status']);
        $this->update($c, $tc, 'cancel');
        $this->travel(15)->seconds();
        self::assertSame('ready', $this->update($b, $tb)['status']);
        self::assertSame(200, $this->update($a, $ta)['range']);
        self::assertSame('waiting', $this->search($this->player(), 'casual')['status']);
    }

    public function test_an_unanswered_match_requeues_only_the_responder_and_stale_searches_expire(): void
    {
        [$a, $b] = [$this->player(), $this->player()];
        $ta = $this->search($a);
        $tb = $this->search($b);
        $this->update($b, $tb, 'accept');
        $this->travel(12)->seconds();
        $this->update($b, $tb);
        $this->travel(8)->seconds();
        self::assertSame('idle', $this->update($a, $ta)['status']);
        $back = $this->update($b, $tb);
        self::assertSame('waiting', $back['status']);
        self::assertSame(20, $back['waited']);
        $this->travel(Matchmaker::HEARTBEAT_TTL)->seconds();
        $this->artisan('games:expire')->assertSuccessful();
        self::assertSame('idle', $this->update($b, $tb)['status']);
        $this->assertDatabaseCount('match_tickets', 0);
        $this->assertDatabaseCount('reward_transactions', 0);
    }

    public function test_ranked_draft_dodging_costs_elo_but_no_one_earns_early_currency(): void
    {
        $a = $this->player();
        $b = $this->player();
        $game = $this->pair($a, $b);
        self::assertSame('draft', $game->phase);
        self::assertTrue($game->ranked);
        self::assertSame([], $game->state['loadouts'][$a->id]);
        self::assertSame([], $game->state['loadouts'][$b->id]);
        self::assertSame(60, $game->turn_due_at->timestamp - now()->timestamp);
        $this->assertDatabaseCount('match_tickets', 0);
        $this->assertDatabaseCount('game_records', 2);
        $this->act($game, $a->id, 'resign');
        self::assertSame(984, $a->fresh()->rating);
        self::assertSame(1016, $b->fresh()->rating);
        self::assertSame(1, $b->fresh()->ranked_wins);
        self::assertSame(1, $a->fresh()->ranked_games);
        self::assertSame(0, $game->state['rewards'][$b->id]['currency']);
        self::assertNull($game->turn_due_at);
        $this->postJson('/games/'.$game->code.'/actions', ['type' => 'resign', 'version' => $game->version])->assertUnprocessable();
        $this->assertDatabaseCount('reward_transactions', 2);
        self::assertSame(12, Elo::gain(1100, 1000));
        self::assertSame(20, Elo::gain(1000, 1100));
        self::assertSame(0, Elo::gain(1000, 0));
    }

    public function test_each_player_sees_their_actual_stakes_and_the_lobby_settles_an_expired_draft_once(): void
    {
        $a = $this->player(1000);
        $b = $this->player(1100);
        $game = $this->pair($a, $b);
        self::assertSame(['win' => 20, 'loss' => 12], $game->visibleTo($a->id)['stakes']);
        self::assertSame(['win' => 12, 'loss' => 20], $game->visibleTo($b->id)['stakes']);
        $quitter = User::findOrFail($game->state['turn_player_id']);
        $this->travel(60)->seconds();
        $expected = $quitter->id === $a->id ? 988 : 1080;
        $this->actingAs($quitter)->get('/')->assertInertia(fn (AssertableInertia $page) => $page
            ->where('active', null)->where('auth.user.rating', $expected)->where('auth.user.ranked_games', 1));
        $this->getJson('/games/'.$game->code.'/state')->assertOk()->assertJsonPath('game.state.finish_reason', 'timeout')
            ->assertJsonMissingPath('game.stakes');
        self::assertSame(2100, $a->fresh()->rating + $b->fresh()->rating);
        $this->assertDatabaseCount('reward_transactions', 2);
    }

    public function test_rematch_notification_is_private_and_clears_after_cancel_or_disconnect(): void
    {
        [$a, $b] = [$this->player(), $this->player()];
        $game = $this->pair($a, $b);
        $url = '/games/'.$game->code.'/rematch';
        $this->actingAs($a)->getJson($url)->assertForbidden();
        $this->act($game, $a->id, 'resign');
        $this->actingAs($b)->getJson($url)->assertExactJson(['invited' => false]);
        $ticket = $this->search($a, 'rematch', $game->code);
        $this->getJson($url)->assertExactJson(['invited' => false]);
        $this->actingAs($b)->getJson($url)->assertExactJson(['invited' => true]);
        $this->actingAs($this->player())->getJson($url)->assertForbidden();
        $this->update($a, $ticket, 'cancel');
        $this->actingAs($b)->getJson($url)->assertExactJson(['invited' => false]);
        $this->search($a, 'rematch', $game->code);
        $this->travel(Matchmaker::HEARTBEAT_TTL)->seconds();
        $this->actingAs($b)->getJson($url)->assertExactJson(['invited' => false]);
        self::assertSame('waiting', $this->search($b, 'rematch', $game->code)['status']);
        self::assertSame(0, Game::where('phase', 'draft')->count());
    }

    public function test_a_ranked_pair_cannot_farm_each_other_and_no_machine_ever_fills_the_queue(): void
    {
        $a = $this->player();
        $b = $this->player();
        $this->act($this->pair($a, $b), $a->id, 'resign');
        $this->act($this->pair($a, $b), $b->id, 'resign');
        $ta = $this->search($a);
        $tb = $this->search($b);
        foreach (range(1, 6) as $_) {
            $this->travel(15)->seconds();
            self::assertSame('waiting', $this->update($a, $ta)['status']);
            $status = $this->update($b, $tb);
            self::assertSame('waiting', $status['status']);
        }
        self::assertSame(300, $status['range']);
        $this->travel(1)->day();
        $this->pair($a, $b);
    }

    public function test_a_single_live_clock_survives_reconnect_movement_and_turning_then_expires_once(): void
    {
        $game = $this->pair($this->player(), $this->player());
        $this->draft($game);
        $due = $game->turn_due_at;
        self::assertSame(105, $due->timestamp - now()->timestamp);
        $this->travel(17)->seconds();
        $this->act($game, $game->host_id, 'ready');
        self::assertTrue($game->turn_due_at->eq($due));
        $this->act($game, $game->guest_id, 'ready');
        self::assertSame(90, $game->turn_due_at->timestamp - now()->timestamp);
        $this->travel(77)->seconds();
        $unit = $game->state['units'][0];
        $this->act($game, $game->host_id, 'move', ['unit_id' => $unit['id'], 'x' => $unit['x'], 'y' => 6]);
        $this->act($game, $game->host_id, 'face', ['unit_id' => $unit['id'], 'facing' => 'west']);
        self::assertSame(13, $game->turn_due_at->timestamp - now()->timestamp);
        $this->getJson('/games/'.$game->code.'/state')->assertJsonPath('game.state.phase', 'battle');
        $this->travel(13)->seconds();
        $this->postJson('/games/'.$game->code.'/actions', ['version' => $game->version, 'type' => 'end_turn'])->assertConflict();
        $game->refresh();
        self::assertSame($game->guest_id, $game->state['winner_id']);
        self::assertSame('timeout', $game->state['finish_reason']);
        $this->getJson('/games/'.$game->code.'/state')->assertOk();
        self::assertSame(1016, User::find($game->guest_id)->rating);
        $this->assertDatabaseCount('reward_transactions', 2);
    }

    public function test_both_unready_at_timeout_is_void_and_one_unready_loses(): void
    {
        foreach ([false, true] as $ready) {
            $game = $this->pair($this->player(), $this->player());
            $this->draft($game);
            if ($ready) {
                $this->act($game, $game->host_id, 'ready');
            }
            $this->travel(105)->seconds();
            $this->artisan('games:expire')->assertSuccessful();
            $game->refresh();
            self::assertSame($ready ? $game->host_id : null, $game->state['winner_id']);
            self::assertSame($ready ? 984 : 1000, User::find($game->guest_id)->rating);
        }
    }

    public function test_ranked_and_its_friendly_rematch_both_use_six_distinct_champions(): void
    {
        $a = $this->player();
        $b = $this->player();
        $ranked = $this->pair($a, $b);
        $this->draft($ranked);
        $this->act($ranked, $a->id, 'resign');
        $this->search($a, 'rematch', $ranked->code);
        $result = $this->search($b, 'rematch', $ranked->code);
        $friendly = Game::where('code', $result['code'])->firstOrFail();
        self::assertFalse($friendly->ranked);
        self::assertFalse($friendly->state['rules']['footmen']);
        $this->draft($friendly);
        self::assertEquals($ranked->state['draft_picks'], $friendly->state['draft_picks']);
    }

    public function test_rematch_is_mutual_private_reverses_seats_reuses_offers_and_never_awards_points(): void
    {
        $a = $this->player();
        $b = $this->player();
        $game = $this->pair($a, $b, 'casual');
        self::assertFalse($game->ranked);
        self::assertSame('druid', $game->state['offers'][$a->id][0]);
        $opening = $game->state['offers'];
        $this->draft($game, 4);
        $this->act($game, $game->guest_id, 'resign');
        $this->actingAs($this->player())->postJson('/matchmaking', ['pool' => 'rematch', 'code' => $game->code])->assertForbidden();
        $ta = $this->search($a, 'rematch', $game->code);
        self::assertSame('waiting', $ta['status']);
        $tb = $this->search($b, 'rematch', $game->code);
        self::assertSame('matched', $tb['status']);
        self::assertSame($tb, $this->update($a, $ta));
        $return = Game::where('code', $tb['code'])->firstOrFail();
        self::assertSame($game->guest_id, $return->host_id);
        self::assertSame($game->host_id, $return->guest_id);
        self::assertEquals($opening, $return->state['offers']);
        $this->draft($return, 4);
        self::assertEquals($game->state['draft_picks'], $return->state['draft_picks']);
        $this->act($return, $return->host_id, 'ready');
        $this->act($return, $return->guest_id, 'ready');
        foreach (range(1, 8) as $_) {
            $this->act($return, $return->state['turn_player_id'], 'end_turn');
        }
        $this->act($return, $a->id, 'resign');
        self::assertSame([], $return->state['rewards']);
        self::assertSame(1000, $b->fresh()->rating);
        $this->assertDatabaseCount('reward_transactions', 0);
    }
}
