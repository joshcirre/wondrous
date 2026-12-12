<?php

use App\Models\Game;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('queue.{id}', fn (User $user, string $id) => (string) $user->id === $id);
Broadcast::channel('game.{id}', fn (User $user, string $id) => Game::find($id)?->hasPlayer($user->id) ?? false);
