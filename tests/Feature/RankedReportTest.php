<?php

namespace Tests\Feature;

use App\Models\Game;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class RankedReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_report_uses_saved_pre_match_ratings_distinguishes_exits_and_excludes_mirror_picks(): void
    {
        $a = User::factory()->create(['name' => 'Secret Name', 'rating' => 700]);
        $b = User::factory()->create(['rating' => 1800]);
        $state = [
            'matchmaking' => ['pool' => 'ranked'], 'finish_reason' => 'elimination',
            'winner_id' => $b->id, 'turn_number' => 9,
            'ratings' => [$a->id => 1100, $b->id => 1000],
            'rewards' => [$a->id => ['ranked_games' => 11], $b->id => ['ranked_games' => 23]],
            'draft_picks' => [$a->id => ['knight', 'warden'], $b->id => ['knight', 'rogue']],
        ];
        $save = fn (array $changes = [], array $attributes = []) => Game::create($attributes + [
            'id' => (string) Str::ulid(), 'code' => strtoupper(Str::random(6)), 'name' => 'Private game',
            'mode' => 'multiplayer', 'time_control' => 'live', 'host_id' => $a->id, 'guest_id' => $b->id,
            'ranked' => true, 'phase' => 'finished', 'settled_at' => now(), 'state' => $changes + $state,
        ]);
        $save();
        $save(['winner_id' => $a->id, 'rewards' => [$a->id => ['ranked_games' => 10], $b->id => ['ranked_games' => 21]]]);
        $save(['finish_reason' => 'timeout']);
        $save(['finish_reason' => 'resign', 'turn_number' => 0]);
        $save(['finish_reason' => 'timeout', 'winner_id' => null]);
        $save(['matchmaking' => null]);
        $save([], ['ranked' => false]);
        $save([], ['settled_at' => now()->subDays(8)]);
        $this->artisan('games:ranked-report --days=7')
            ->expectsOutputToContain('Ranked games 5 · Lost on time 1 · Early finishes 1 · Void 1')
            ->expectsOutputToContain('First seat won 1 of 2')
            ->expectsTable(['Elo gap', 'Games', 'Expected wins', 'Actual wins'], [
                ['1–100', 1, '64.0%', '0.0%'],
                ['101–200', 0, '—', '—'],
                ['201–300', 0, '—', '—'],
            ])
            ->expectsTable(['Only one team drafted', 'Games', 'Wins', 'Win rate'], [
                ['Iron Warden', 2, 1, '50.0%'],
                ['Velvet Rogue', 2, 1, '50.0%'],
            ])
            ->doesntExpectOutputToContain('Secret Name')
            ->assertSuccessful();
        $this->assertDatabaseCount('games', 8);
        $this->assertDatabaseCount('reward_transactions', 0);
    }

    public function test_empty_report_has_no_misleading_percentages_and_rejects_invalid_windows(): void
    {
        $this->artisan('games:ranked-report')->expectsOutputToContain('Ranked games 0')
            ->doesntExpectOutputToContain('%')->assertSuccessful();
        $this->artisan('games:ranked-report --days=-5')->assertExitCode(2);
    }
}
