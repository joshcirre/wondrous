<?php

namespace App\Http\Controllers;

use App\Game\CharacterCatalog;
use App\Game\MatchCredit;
use App\Game\Progression;
use App\Models\Game;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CollectionController extends Controller
{
    public function index(Request $r)
    {
        return Inertia::render('Collection', ['catalog' => CharacterCatalog::champions(), 'owned' => $r->user()->collection ?? [], 'loadout' => $r->user()->loadout ?? []]);
    }

    public function loadout(Request $r)
    {
        abort_unless(Progression::for($r->user())['unlocks']['loadouts'], 422, Progression::LOADOUTS_HINT);
        $v = $r->validate(['cards' => 'present|array|list|max:4', 'cards.*' => ['string', 'distinct', Rule::in($r->user()->collection ?? [])]]);
        $r->user()->forceFill(['loadout' => $v['cards']])->save();

        return back()->with('message', 'Your draft preferences are saved.');
    }

    public function recruit(Request $request)
    {
        abort_unless(Progression::for($request->user())['unlocks']['loadouts'], 422, Progression::LOADOUTS_HINT);
        $specialists = array_keys(array_filter(CharacterCatalog::champions(), fn ($champion) => ! $champion['standard']));
        $id = $request->validate(['character_id' => ['required', 'string', Rule::in($specialists)]])['character_id'];

        return DB::transaction(function () use ($request, $id) {
            $user = User::whereKey($request->user()->id)->lockForUpdate()->firstOrFail();
            $owned = $user->collection ?? [];
            abort_if(in_array($id, $owned, true), 422, 'This champion is already in your warband.');
            abort_if($user->currency < 100, 422, 'You need 100 crowns to recruit a specialist.');
            $user->collection = [...$owned, $id];
            $user->currency -= 100;
            $user->save();
            DB::table('reward_transactions')->insert([
                'user_id' => $user->id, 'source' => 'recruit:'.$user->id.':'.$id, 'kind' => 'recruit',
                'amount' => -100, 'details' => json_encode(['character_id' => $id]), 'created_at' => now(), 'updated_at' => now(),
            ]);

            return response()->json(['character_id' => $id, 'currency' => $user->currency, 'owned' => $user->collection]);
        }, 3);
    }

    public function claim(Request $r, string $code)
    {
        $v = $r->validate(['character_id' => 'required|string']);

        return Cache::lock('claim:'.$code, 15)->block(5, fn () => DB::transaction(function () use ($r, $code, $v) {
            $g = Game::where('code', strtoupper($code))->lockForUpdate()->firstOrFail();
            $id = $r->user()->id;
            abort_if(isset($g->state['rematch_of']), 422, 'Friendly rematches do not award champions.');
            abort_if($g->mode === 'practice', 422, 'Practice games do not award cards or currency.');
            abort_unless($g->state['phase'] === 'finished' && $g->state['winner_id'] === $id, 403);
            abort_unless($g->settled_at && MatchCredit::qualifies($g->state), 422, 'Complete at least eight battle turns to earn a character.');
            abort_if(in_array($id, $g->claims ?? []), 422, 'Your reward has already been claimed.');
            abort_unless(in_array($v['character_id'], $g->state['reward_candidates'][$id] ?? []), 422, 'Choose a loan character you drafted in this match.');
            $user = User::whereKey($id)->lockForUpdate()->firstOrFail();
            $owned = $user->collection ?? [];
            $duplicate = in_array($v['character_id'], $owned);
            if (! $duplicate) {
                $owned[] = $v['character_id'];
            }
            $user->collection = $owned;
            if ($duplicate) {
                $user->currency += 40;
            } $user->save();
            $g->claims = [...($g->claims ?? []), $id];
            $g->save();
            DB::table('reward_transactions')->insert(['user_id' => $id, 'source' => 'claim:'.$g->id.':'.$id, 'kind' => 'claim', 'amount' => $duplicate ? 40 : 0, 'details' => json_encode($v + ['duplicate' => $duplicate]), 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(['game' => $g->visibleTo($id), 'duplicate' => $duplicate]);
        }));
    }

    public function rankings(Request $r)
    {
        if (! Progression::for($r->user())['unlocks']['rankings']) {
            return redirect('/');
        }

        return Inertia::render('Rankings', ['catalog' => CharacterCatalog::champions(), 'players' => User::select('id', 'name', 'avatar_character_id', 'rating', 'ranked_wins', 'ranked_games')
            ->where('ranked_games', '>', 0)->orderByDesc('rating')->orderByDesc('ranked_wins')->orderBy('id')->limit(100)->get()]);
    }
}
