<?php

namespace App\Http\Middleware;

use App\Game\Elo;
use App\Game\Progression;
use App\Game\StatusCatalog;
use App\Services\Matchmaker;
use App\Services\MatchService;
use App\Support\ReleaseVersion;
use Illuminate\Http\Request;
use Inertia\Middleware;
use Symfony\Component\HttpFoundation\Response;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    // Updates are announced by ReleaseNotice. Background Inertia visits must never force a reload mid-turn.
    public function version(Request $request): ?string
    {
        return null;
    }

    public function onVersionChange(Request $request, Response $response): Response
    {
        return $response;
    }

    public function share(Request $request): array
    {
        // State polling and queue heartbeats return JSON. Only resolve the account
        // and match-history queries when rendering the corresponding Inertia props.
        return [
            ...parent::share($request),
            'release' => fn () => app(ReleaseVersion::class)->current(),
            'ticket' => fn () => $request->user() ? Matchmaker::liveTicket($request->user()->id)?->status() : null,
            'placements' => Elo::PLACEMENTS,
            'liveClock' => ['acceptance' => Matchmaker::READY_SECONDS] + MatchService::CLOCK,
            'auth' => fn () => ['user' => $request->user()?->only(
                'id', 'name', 'username', 'email', 'avatar_character_id',
                'rating', 'ranked_games', 'ranked_wins', 'currency', 'wins', 'losses'
            )],
            'progression' => fn () => Progression::for($request->user()),
            'flash' => ['message' => fn () => $request->session()->get('message')],
            'status_catalog' => fn () => StatusCatalog::all(),
        ];
    }
}
