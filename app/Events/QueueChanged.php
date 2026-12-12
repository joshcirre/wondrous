<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;

final class QueueChanged implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    public function __construct(public int $userId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('queue.'.$this->userId)];
    }

    public function broadcastAs(): string
    {
        return 'queue.changed';
    }

    public function broadcastWith(): array
    {
        return ['refresh' => true];
    }
}
