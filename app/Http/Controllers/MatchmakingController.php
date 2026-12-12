<?php

namespace App\Http\Controllers;

use App\Models\Game;
use App\Services\Matchmaker;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MatchmakingController extends Controller
{
    public function status(Request $request): JsonResponse
    {
        $id = $request->user()->id;
        $ticket = Matchmaker::liveTicket($id);
        $live = $ticket ? null : Game::liveFor($id);

        return response()->json($ticket?->status() ?? ($live?->fromQueue()
            ? ['status' => 'matched', 'code' => $live->code] : ['status' => 'idle']))->header('Cache-Control', 'private, no-store');
    }

    public function invitation(Request $request, string $code): JsonResponse
    {
        $game = Game::where('code', strtoupper($code))->firstOrFail();
        $viewer = $request->user()->id;
        abort_unless($game->hasPlayer($viewer) && $game->phase === 'finished'
            && $game->mode === 'multiplayer' && $game->time_control === 'live' && $game->guest_id, 403);
        $other = $game->host_id === $viewer ? $game->guest_id : $game->host_id;

        return response()->json(['invited' => Matchmaker::liveTicket($other)?->rematch_of === $game->id])
            ->header('Cache-Control', 'private, no-store');
    }

    public function search(Request $request, Matchmaker $maker): JsonResponse
    {
        $input = $request->validate([
            'pool' => 'required|in:casual,ranked,rematch',
            'code' => 'required_if:pool,rematch|nullable|string|size:6|alpha_num:ascii',
        ]);

        return response()->json($maker->search($request->user(), $input['pool'], $input['code'] ?? null));
    }

    public function update(Request $request, Matchmaker $maker): JsonResponse
    {
        $input = $request->validate([
            'action' => 'required|in:pulse,accept,cancel', 'id' => 'required|ulid',
            'proposal' => 'required_if:action,accept|nullable|ulid',
        ]);

        return response()->json($maker->update($request->user(), $input['action'], $input['id'], $input['proposal'] ?? null));
    }
}
