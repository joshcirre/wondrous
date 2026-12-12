<?php

namespace App\Services;

use App\Game\ComputerOpponent;
use App\Game\GameEngine;
use App\Game\LessonCatalog;
use App\Game\Scenarios\FirstMatch;
use App\Game\Tactics\LossLesson;
use App\Game\Tactics\TurnHistory;
use App\Models\Game;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/** A private practice board tied to this session. No accounts, match records or rewards. */
final class GuestPractice
{
    // IDs are local to the engine. Guest boards never reference the users table.
    private const PLAYER = 1;

    public function __construct(private GameEngine $engine, private ComputerOpponent $computer) {}

    private function key(Request $request): string
    {
        return 'practice:'.hash('sha256', $request->session()->getId());
    }

    public function lesson(Request $request, LossLesson $lessons): ?array
    {
        $board = Cache::get($this->key($request));
        abort_unless($board && $request->query('id') === $board['id'], 404);
        abort_unless(($board['state']['finish_reason'] ?? null) === 'elimination'
            && $board['state']['winner_id'] === ComputerOpponent::ID, 403);

        return $lessons->find($board['history'] ?? []);
    }

    public function board(Request $request, ?array $command = null): array
    {
        $key = $this->key($request);

        // Serialise tabs independently of session writes from other routes (including /release).
        return Cache::lock($key.':lock', 15)->block(5, function () use ($key, $command) {
            $board = Cache::get($key);
            if ($command) {
                abort_unless($board && $command['id'] === $board['id'] && $command['version'] === $board['version'],
                    409, 'This practice board changed. Check the refreshed position before playing.');
            }
            if (! $board || ($command['type'] ?? null) === 'restart') {
                $board = $this->opening();
            } elseif ($command) {
                $state = LessonCatalog::advance($this->engine->apply($board['state'], self::PLAYER, $command['type'], $command));
                $board['history'] ??= [];
                TurnHistory::record($board['history'], self::PLAYER, $board['state'], $state);
                $events = $state['events'];
                foreach ($this->computer->respond($this->engine, $state) as [, $reply]) {
                    TurnHistory::record($board['history'], self::PLAYER, $state, $reply);
                    $state = $reply;
                    array_push($events, ...$state['events']);
                }
                // A single guest version includes the computer's complete, ordered response.
                $state['events'] = $events;
                $board['state'] = $state;
                $board['version']++;
            }
            Cache::put($key, $board, now()->addMinutes(config('session.lifetime')));

            unset($board['history']);
            // Apply the same visibility rules and legal options as a saved game.
            $game = new Game($board + [
                'code' => 'practice', 'name' => 'The Sunlit Glade', 'mode' => 'practice',
                'ranked' => false, 'time_control' => 'live', 'reduced_board' => true,
            ]);

            return $game->visibleTo(self::PLAYER);
        });
    }

    private function opening(): array
    {
        $state = $this->engine->create(self::PLAYER, 'You');
        $state['mode'] = 'practice';
        $state = $this->engine->apply($state, ComputerOpponent::ID, 'join', [
            'id' => ComputerOpponent::ID, 'name' => 'Computer',
        ]);

        return [
            'id' => (string) Str::ulid(), 'created_at' => now()->toISOString(),
            'state' => FirstMatch::begin($state), 'version' => 1,
        ];
    }
}
