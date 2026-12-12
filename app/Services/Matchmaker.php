<?php

namespace App\Services;

use App\Events\GameUpdated;
use App\Events\QueueChanged;
use App\Game\Progression;
use App\Models\Game;
use App\Models\MatchTicket;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** A ticket is private to its owner. Only a double acceptance reveals a board or an opponent. */
final class Matchmaker
{
    public const HEARTBEAT_TTL = 18;

    public const READY_SECONDS = 20;

    private const DAILY_PAIR_LIMIT = 2;

    public function __construct(private MatchService $matches) {}

    public function search(User $viewer, string $pool, ?string $code = null): array
    {
        return DB::transaction(function () use ($viewer, $pool, $code) {
            $user = User::whereKey($viewer->id)->lockForUpdate()->firstOrFail();
            abort_if(Game::liveFor($user->id), 422, 'Resume or leave your live match first.');
            if ($pool === 'ranked') {
                abort_unless(Progression::for($user)['unlocks']['ranked'], 422, Progression::RANKED_HINT);
            }
            $original = null;
            if ($pool === 'rematch') {
                $original = Game::where('code', strtoupper($code))->firstOrFail();
                abort_unless($original->hasPlayer($user->id), 403);
                abort_unless($original->mode === 'multiplayer' && $original->phase === 'finished'
                    && $original->time_control === 'live' && $original->guest_id, 422, 'A finished live duel is required.');
            }
            $ticket = $this->current($user->id);
            if ($ticket) {
                abort_if($ticket->pool !== $pool || $ticket->rematch_of !== $original?->id, 409, 'Leave your current search first.');
            } else {
                $ticket = MatchTicket::create([
                    'user_id' => $user->id, 'rating' => $user->rating, 'pool' => $pool,
                    'queued_at' => now(), 'seen_at' => now(), 'rematch_of' => $original?->id,
                ]);
                if ($original) {
                    event(new GameUpdated($original->id, $original->version));
                }
            }

            return $this->poll($ticket);
        }, 5);
    }

    public function update(User $viewer, string $action, string $id, ?string $proposal): array
    {
        return DB::transaction(function () use ($viewer, $action, $id, $proposal) {
            $ticket = $this->current($viewer->id);
            if (! $ticket) {
                // The other acceptance may have committed, including after a network timeout.
                $live = Game::liveFor($viewer->id);

                return $live?->fromQueue() ? $this->found($live) : ['status' => 'idle'];
            }
            // A stale tab cannot accept a new pairing, cancel a newer search or keep it alive.
            $responding = $action === 'accept' || ($action === 'cancel' && $proposal !== null);
            if ($ticket->id !== $id || ($responding && $ticket->proposal !== $proposal)) {
                return $ticket->status();
            }
            if ($action === 'cancel') {
                $this->withdraw($ticket);

                return ['status' => 'idle'];
            }
            if ($action === 'accept' && $ticket->proposal) {
                $ticket->update(['accepted_at' => $ticket->accepted_at ?? now(), 'seen_at' => now()]);
                $other = $this->partner($ticket);
                if ($other?->accepted_at) {
                    return $this->start($ticket, $other);
                }
                event(new QueueChanged($ticket->user_id));

                return $ticket->status();
            }

            return $this->poll($ticket);
        }, 5);
    }

    /** Explicit sign-out should release a waiting opponent immediately. Never forfeit a started game. */
    public function leave(User $viewer): void
    {
        DB::transaction(function () use ($viewer) {
            if ($ticket = $this->current($viewer->id)) {
                $this->withdraw($ticket);
            }
        }, 5);
    }

    public static function liveTicket(int $userId): ?MatchTicket
    {
        return MatchTicket::where('user_id', $userId)->where(function ($query) {
            $query->where('seen_at', '>', now()->subSeconds(self::HEARTBEAT_TTL))
                ->orWhere('respond_by', '>', now());
        })->first();
    }

    /** Resolve stale searches and unanswered proposals on contact, even with no scheduler. */
    private function current(int $userId): ?MatchTicket
    {
        $ticket = MatchTicket::where('user_id', $userId)->lockForUpdate()->first();
        if (! $ticket) {
            return null;
        }
        if ($ticket->proposal) {
            $other = $this->partner($ticket);
            if ($other && $ticket->respond_by->isFuture()) {
                return $ticket;
            }
            foreach (array_filter([$ticket, $other]) as $member) {
                if ($member->accepted_at && $member->seen_at->gt(now()->subSeconds(self::HEARTBEAT_TTL))) {
                    $this->release($member);
                } else {
                    $member->delete();
                }
            }

            return $ticket->exists ? $ticket : null;
        }
        if ($ticket->seen_at->lte(now()->subSeconds(self::HEARTBEAT_TTL))) {
            $ticket->delete();

            return null;
        }

        return $ticket;
    }

    private function poll(MatchTicket $ticket): array
    {
        $ticket->update(['seen_at' => now()]);
        if ($ticket->proposal) {
            return $ticket->status();
        }
        $other = $this->opponent($ticket);
        if (! $other) {
            return $ticket->status();
        }
        if ($ticket->pool === 'rematch') {
            // Both explicitly requested this exact rematch from the result screen.
            return $this->start($ticket, $other);
        }
        $pair = ['proposal' => (string) Str::ulid(), 'respond_by' => now()->addSeconds(self::READY_SECONDS)];
        $ticket->update($pair);
        $other->update($pair);
        event(new QueueChanged($other->user_id));

        return $ticket->status();
    }

    private function opponent(MatchTicket $ticket): ?MatchTicket
    {
        $query = MatchTicket::where('pool', $ticket->pool)->where('user_id', '!=', $ticket->user_id)
            ->whereNull('proposal')->where('seen_at', '>', now()->subSeconds(self::HEARTBEAT_TTL))
            ->where('rematch_of', $ticket->rematch_of);
        if (($range = $ticket->range()) !== null) {
            $query->whereBetween('rating', [max(0, $ticket->rating - $range), $ticket->rating + $range]);
        }
        if ($ticket->pool === 'ranked') {
            $query->whereNotIn('user_id', $this->recentOpponents($ticket->user_id));
        }
        // Use a signed difference even on MySQL where the rating column is unsigned.
        $candidates = $query->orderByRaw('ABS(CAST(rating AS DECIMAL(12,0)) - ?)', [$ticket->rating])
            ->orderBy('queued_at')->orderBy('id')->get();
        foreach ($candidates as $candidate) {
            if ($candidate->range() !== null && abs($candidate->rating - $ticket->rating) > $candidate->range()) {
                continue;
            }
            // Re-check after acquiring the row. A candidate may have matched elsewhere in the meantime.
            $other = (clone $query)->whereKey($candidate->id)->lockForUpdate()->first();
            if ($other) {
                return $other;
            }
        }

        return null;
    }

    private function recentOpponents(int $id): array
    {
        return Game::where('ranked', true)->where('phase', 'finished')->where('settled_at', '>', now()->subDay())
            ->where(fn ($query) => $query->where('host_id', $id)->orWhere('guest_id', $id))
            ->get(['host_id', 'guest_id'])->countBy(fn (Game $game) => $game->host_id === $id ? $game->guest_id : $game->host_id)
            ->filter(fn ($count) => $count >= self::DAILY_PAIR_LIMIT)->keys()->all();
    }

    private function partner(MatchTicket $ticket): ?MatchTicket
    {
        return MatchTicket::where('proposal', $ticket->proposal)->where('user_id', '!=', $ticket->user_id)->lockForUpdate()->first();
    }

    private function withdraw(MatchTicket $ticket): void
    {
        if ($ticket->proposal && ($other = $this->partner($ticket))) {
            $this->release($other);
        }
        $ticket->delete();
        if ($ticket->rematch_of && ($original = Game::find($ticket->rematch_of))) {
            event(new GameUpdated($original->id, $original->version));
        }
        event(new QueueChanged($ticket->user_id));
    }

    private function release(MatchTicket $ticket): void
    {
        $ticket->update(['proposal' => null, 'accepted_at' => null, 'respond_by' => null]);
        event(new QueueChanged($ticket->user_id));
    }

    private function start(MatchTicket $ticket, MatchTicket $other): array
    {
        $ids = [$ticket->user_id, $other->user_id];
        $players = User::whereKey($ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
        foreach ([$ticket, $other] as $member) {
            $player = $players[$member->user_id];
            if (Game::liveFor($player->id) || ($ticket->pool === 'ranked' && ! Progression::for($player)['unlocks']['ranked'])) {
                $this->withdraw($member);

                return $member === $ticket ? ['status' => 'idle'] : $ticket->refresh()->status();
            }
        }
        $original = $ticket->rematch_of ? Game::findOrFail($ticket->rematch_of) : null;
        $host = $original ? $original->guest_id : $ids[random_int(0, 1)];
        $guest = $host === $ids[0] ? $ids[1] : $ids[0];
        $game = $this->matches->paired($players[$host], $players[$guest], $ticket->pool, $original);
        MatchTicket::whereIn('user_id', $ids)->delete();
        foreach ($ids as $id) {
            event(new QueueChanged($id));
        }

        return $this->found($game);
    }

    private function found(Game $game): array
    {
        return ['status' => 'matched', 'code' => $game->code];
    }

    public function prune(): void
    {
        MatchTicket::where('respond_by', '<=', now())->pluck('user_id')->each(fn ($id) => DB::transaction(fn () => $this->current($id), 5));
        MatchTicket::whereNull('proposal')->where('seen_at', '<=', now()->subSeconds(self::HEARTBEAT_TTL))->delete();
    }
}
