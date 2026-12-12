<?php

namespace App\Http\Controllers;

use App\Game\CharacterCatalog;
use App\Game\Tactics\Challenges;
use App\Game\Tactics\LossLesson;
use App\Game\Tactics\TurnHistory;
use App\Models\Game;
use App\Services\GuestPractice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class TacticsController extends Controller
{
    public function practice(Challenges $challenges)
    {
        return Inertia::render('Tactics', [
            'catalog' => CharacterCatalog::all(),
            'challenges' => $challenges->all(),
        ]);
    }

    public function guest(Request $request, GuestPractice $practice, LossLesson $lessons)
    {
        return response()->json(['lesson' => $practice->lesson($request, $lessons)])->header('Cache-Control', 'no-store, private');
    }

    public function lesson(Request $request, string $code, LossLesson $lessons)
    {
        $viewer = $request->user()->id;
        $game = Game::where('code', strtoupper($code))->firstOrFail();
        abort_unless($game->hasPlayer($viewer) && $game->phase === 'finished'
            && ($game->state['finish_reason'] ?? null) === 'elimination'
            && $game->state['winner_id'] !== $viewer, 403);

        $history = $this->history($game, $viewer);

        return response()->json(['lesson' => $lessons->find($history)])->header('Cache-Control', 'no-store, private');
    }

    /**
     * Index only commands that begin a turn or could deal the recorded finishing blow.
     * Fetch the four positions needed per candidate rather than every board in a long game.
     */
    private function history(Game $game, int $viewer): array
    {
        $defeats = [];
        foreach ($game->state['story']['defeats'] ?? [] as $death) {
            if ($death['defender_owner_id'] === $viewer && ($death['cause'] ?? null) !== 'burn') {
                $defeats[$death['turn']] = true;
            }
        }
        if (! $defeats) {
            return [];
        }

        $records = DB::table('game_records')->where('game_id', $game->id);
        $index = (clone $records)->whereIn('action', ['scenario', 'ready', 'end_turn', 'attack', 'skill'])
            ->orderBy('version')->pluck('action', 'version');
        $turn = 0;
        $starts = $probes = $ids = [];
        foreach ($index as $version => $action) {
            if ($action === 'ready' || $action === 'scenario') {
                $turn = 1;
                $starts[$turn] = $version;
            } elseif ($action === 'end_turn') {
                $starts[++$turn] = $version;
            } elseif (isset($defeats[$turn], $starts[$turn - 1])) {
                $probe = [$starts[$turn - 1], $starts[$turn] - 1, $version - 1, $version];
                $probes[] = $probe;
                array_push($ids, ...$probe);
            }
        }
        $frames = $records->whereIn('version', array_unique($ids))->pluck('state', 'version')
            ->map(fn ($state) => json_decode($state, true));
        $history = [];
        foreach ($probes as [$open, $last, $before, $after]) {
            if (isset($frames[$open], $frames[$last], $frames[$before], $frames[$after])) {
                TurnHistory::capture($history, $viewer, $frames[$open], $frames[$last], $frames[$before], $frames[$after]);
            }
        }

        return $history;
    }
}
