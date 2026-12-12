<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;

class MatchTicket extends Model
{
    use HasUlids;

    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'user_id' => 'integer', 'rating' => 'integer', 'queued_at' => 'datetime',
            'seen_at' => 'datetime', 'respond_by' => 'datetime', 'accepted_at' => 'datetime',
        ];
    }

    public function waited(): int
    {
        return max(0, now()->timestamp - $this->queued_at->timestamp);
    }

    /** Casual play opens up after thirty seconds. Ranked always has an upper bound. */
    public function range(): ?int
    {
        return match ($this->pool) {
            'ranked' => min(300, 100 + 50 * intdiv($this->waited(), 15)),
            'casual' => $this->waited() < 30 ? 200 : null,
            default => null,
        };
    }

    public function status(): array
    {
        return [
            'id' => $this->id,
            'pool' => $this->pool,
            'status' => $this->accepted_at ? 'accepted' : ($this->proposal ? 'ready' : 'waiting'),
            'waited' => $this->waited(),
            'range' => $this->range(),
            'proposal' => $this->proposal,
            'remaining' => $this->respond_by ? max(0, $this->respond_by->timestamp - now()->timestamp) : null,
        ];
    }
}
