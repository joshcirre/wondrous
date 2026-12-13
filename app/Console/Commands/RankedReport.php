<?php

namespace App\Console\Commands;

use App\Game\CharacterCatalog;
use App\Game\Elo;
use App\Game\MatchCredit;
use App\Models\Game;
use Illuminate\Console\Command;

/** Aggregate saved ranked results. No player identifiers, offers or replay frames leave this process. */
final class RankedReport extends Command
{
    protected $signature = 'games:ranked-report {--days=30 : Number of days of finished matches to include}';

    protected $description = 'Check ranked outcomes against pre-match Elo, first seat and one-sided champion picks';

    public function handle(): int
    {
        $days = filter_var($this->option('days'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 3650]]);
        if (! $days) {
            $this->error('Choose a whole number of days from 1 to 3650.');

            return self::INVALID;
        }
        $games = Game::where('mode', 'multiplayer')->where('ranked', true)->where('phase', 'finished')
            ->where('settled_at', '>=', now()->subDays($days))
            ->select(['id', 'host_id', 'guest_id', 'state'])->lazyById(100);
        $total = $timeouts = $early = $void = $played = $firstWins = 0;
        $champs = [];
        $bands = array_fill_keys(['1–100', '101–200', '201–300'], [0, 0, 0.0]);
        foreach ($games as $game) {
            $s = $game->state;
            $first = $game->host_id;
            $second = $game->guest_id;
            if (($s['matchmaking']['pool'] ?? null) !== 'ranked' || ! isset($s['ratings'][$first], $s['ratings'][$second])) {
                continue;
            }
            $total++;
            $winner = $s['winner_id'];
            if ($winner === null) {
                $void++;

                continue;
            }
            if ($s['finish_reason'] === 'timeout') {
                $timeouts++;

                continue;
            }
            if (! MatchCredit::qualifies($s)) {
                $early++;

                continue;
            }
            $played++;
            $firstWins += (int) ($winner === $first);
            // Mirror picks necessarily result in one win and one loss for the same champion.
            foreach ([$first => $second, $second => $first] as $player => $other) {
                foreach (array_diff($s['draft_picks'][$player], $s['draft_picks'][$other]) as $id) {
                    $champs[$id] ??= [0, 0];
                    $champs[$id][0]++;
                    $champs[$id][1] += (int) ($winner === $player);
                }
            }
            // Reward counts are post-match. Game 11 is the first one played after placement.
            if (min($s['rewards'][$first]['ranked_games'] ?? 0, $s['rewards'][$second]['ranked_games'] ?? 0) <= Elo::PLACEMENTS) {
                continue;
            }
            $a = $s['ratings'][$first];
            $b = $s['ratings'][$second];
            $gap = abs($a - $b);
            if ($gap === 0 || $gap > 300) {
                continue;
            }
            $band = $gap <= 100 ? '1–100' : ($gap <= 200 ? '101–200' : '201–300');
            $bands[$band][0]++;
            $bands[$band][1] += (int) ($winner === ($a > $b ? $first : $second));
            $bands[$band][2] += Elo::winChance(max($a, $b), min($a, $b));
        }

        $this->line("Ranked games $total · Lost on time $timeouts · Early finishes $early · Void $void");
        if (! $played) {
            $this->line('No qualifying games in this window.');

            return self::SUCCESS;
        }
        $this->line("Turn 9 or later, excluding timeouts · First seat won $firstWins of $played");

        $percent = static fn ($n, $d) => $d ? sprintf('%.1f%%', 100 * $n / $d) : '—';
        $this->line('Higher-rated player after both placements');
        $rows = [];
        foreach ($bands as $gap => [$count, $wins, $expected]) {
            $rows[] = [$gap, $count, $percent($expected, $count), $percent($wins, $count)];
        }
        $this->table(['Elo gap', 'Games', 'Expected wins', 'Actual wins'], $rows);
        $rows = [];
        foreach (CharacterCatalog::champions() as $id => $champion) {
            if (isset($champs[$id])) {
                [$count, $wins] = $champs[$id];
                $rows[] = [$champion['name'], $count, $wins, $percent($wins, $count)];
            }
        }
        $this->table(['Only one team drafted', 'Games', 'Wins', 'Win rate'], $rows);
        $this->line('Check sample sizes, team composition and player experience before changing balance.');

        return self::SUCCESS;
    }
}
