<?php

namespace App\Game;

use App\Game\Scenarios\FirstMatch;

/** A bounded tactical search. Simulations never consume the real game's random rolls. */
final class ComputerOpponent
{
    // Only present in board state, never a users-table ID or an authenticated actor.
    public const ID = -1;

    private GameEngine $simulation;

    public function __construct()
    {
        $this->simulation = new GameEngine(fn (int $min, int $max) => $max === 100 ? 50 : $min);
    }

    /** Resolve a whole response. Saved matches record each step, guest matches return its events. */
    public function respond(GameEngine $engine, array $state): \Generator
    {
        // At most six placements and ready, or move, attack, follow-up and pass.
        for ($step = 0; $step < 10; $step++) {
            $command = $this->choose($state);
            if (! $command) {
                return;
            }
            $state = LessonCatalog::advance($engine->apply($state, self::ID, $command['type'], $command['payload']));
            yield [$command, $state];
        }

        throw new \LogicException('Computer response exceeded its action limit.');
    }

    /** @return array{type: string, payload: array}|null */
    public function choose(array $state): ?array
    {
        if ($state['phase'] === 'draft' && $state['turn_player_id'] === self::ID) {
            $offers = $state['offers'][self::ID];
            $roles = array_map(fn ($id) => CharacterCatalog::get($id)['role'], $state['draft_picks'][self::ID]);
            usort($offers, function ($a, $b) use ($roles) {
                $score = fn ($id) => CharacterCatalog::get($id)['hp'] / 10 + CharacterCatalog::get($id)['range'] * 4
                    + (in_array(CharacterCatalog::get($id)['role'], $roles) ? 0 : 15);

                return $score($b) <=> $score($a);
            });

            return ['type' => 'draft', 'payload' => ['character_id' => $offers[0]]];
        }
        if ($state['phase'] === 'deployment' && ! in_array(self::ID, $state['ready'], true)) {
            foreach ($state['units'] as $unit) {
                if ($unit['owner_id'] !== self::ID) {
                    continue;
                }
                $front = CharacterCatalog::get($unit['character_id'])['range'] <= 2;
                // Do not swap a melee champion with a Footman and then swap them back forever.
                if ($front && $unit['y'] === 0 && ! array_any($state['units'], fn ($u) => $u['x'] === $unit['x'] && $u['y'] === 1)) {
                    return ['type' => 'deploy', 'payload' => ['unit_id' => $unit['id'], 'x' => $unit['x'], 'y' => 1]];
                }
            }

            return ['type' => 'ready', 'payload' => []];
        }
        if ($state['phase'] !== 'battle' || $state['turn_player_id'] !== self::ID) {
            return null;
        }
        if ($state['acted'] && ! GameEngine::missed($state)) {
            return ['type' => 'end_turn', 'payload' => []];
        }
        if (($state['scenario'] ?? null) === FirstMatch::KEY) {
            $scripted = $this->chooseFirstMatch($state);
            if ($scripted !== false) {
                return $scripted;
            }
        }

        $best = ['type' => 'end_turn', 'payload' => []];
        $bestScore = -INF;
        $paired = Formation::hasFootmen($state);
        $multipleHealers = $paired && count(array_filter($state['units'], fn ($u) => $u['owner_id'] !== self::ID
            && $u['hp'] > 0 && LessonCatalog::isHealer($u['character_id']))) > 1;
        foreach ($state['units'] as $unit) {
            if ($unit['owner_id'] !== self::ID || $unit['hp'] <= 0 || ($unit['statuses']['stun'] ?? 0) > 0
                || ($state['active_unit_id'] && $state['active_unit_id'] !== $unit['id'])
                || ($unit['recovery'] > 0 && $state['active_unit_id'] !== $unit['id'])) {
                continue;
            }
            $positions = [['state' => $state, 'move' => null]];
            if (! $state['moved'] && ! ($unit['statuses']['root'] ?? 0)) {
                $range = CharacterCatalog::get($unit['character_id'])['move'];
                for ($x = 0; $x < 8; $x++) {
                    for ($y = 0; $y < 8; $y++) {
                        if (abs($x - $unit['x']) + abs($y - $unit['y']) > $range) {
                            continue;
                        }
                        $move = ['type' => 'move', 'payload' => ['unit_id' => $unit['id'], 'x' => $x, 'y' => $y]];
                        if ($next = $this->simulate($state, $move)) {
                            $positions[] = ['state' => $next, 'move' => $move];
                        }
                    }
                }
            }
            foreach ($positions as $position) {
                $next = $position['state'];
                $movedUnit = collect($next['units'])->firstWhere('id', $unit['id']);
                $positional = $this->positionScore($next, $movedUnit);
                // Moving into range is worthwhile even when no attack is available yet.
                $candidates = [['command' => null, 'score' => 0.0]];
                $special = CharacterCatalog::get($unit['character_id'])['skill'];
                $before = $this->material($next);
                foreach ($special ? ['attack', 'skill'] : ['attack'] as $type) {
                    foreach ($next['units'] as $target) {
                        $command = ['type' => $type, 'payload' => ['unit_id' => $unit['id'], 'target_id' => $target['id']]];
                        if ($result = $this->simulate($next, $command)) {
                            $score = $this->material($result) - $before;
                            if ($type === 'skill') {
                                $score -= $special['cost'] * 0.12;
                            }
                            // Break mutual healing loops and prefer a guaranteed flank over a
                            // frontal hit that happened to land in the deterministic simulation.
                            if ($multipleHealers && $target['owner_id'] !== self::ID && LessonCatalog::isHealer($target['character_id'])) {
                                $score += 12;
                            }
                            if ($paired && $type === 'attack' && $result['last_action']['side'] === 'rear') {
                                $score += 4;
                            }
                            $candidates[] = ['command' => $command, 'score' => $score];
                        }
                    }
                }
                foreach ($candidates as $candidate) {
                    $command = $position['move'] ?? $candidate['command'];
                    if (! $command) {
                        continue;
                    }
                    $score = $candidate['score'] * 4 + $positional - ($position['move'] ? 0.5 : 0);
                    if ($score > $bestScore) {
                        $bestScore = $score;
                        $best = $command;
                    }
                }
            }
        }

        // Do not waste a spell on an uninjured ally just to activate something.
        if ($best['type'] === 'skill') {
            $result = $this->simulate($state, $best);
            if (! $result || $this->material($result) <= $this->material($state)) {
                return ['type' => 'end_turn', 'payload' => []];
            }
        }

        return $best;
    }

    /** @return array{type: string, payload: array}|false */
    private function chooseFirstMatch(array $state): array|false
    {
        $turn = (int) ($state['turn_number'] ?? 0);
        if ($turn < 2 || $turn > 6 || $turn % 2 !== 0) {
            return false;
        }
        $wardenStunned = $turn === 2 && array_any($state['units'], fn ($u) => $u['owner_id'] === self::ID
            && $u['character_id'] === 'warden' && ! empty($u['statuses']['stun']));
        $steps = FirstMatch::computerScript($wardenStunned)[intdiv($turn, 2)] ?? [];
        foreach ($steps as $step) {
            $command = $this->resolveScript($state, $step);
            if (! $command) {
                return false;
            }
            if ($this->scriptSatisfied($state, $command)) {
                continue;
            }
            if ($this->simulate($state, $command)) {
                return $command;
            }

            return false;
        }

        return ['type' => 'end_turn', 'payload' => []];
    }

    /**
     * @param  array{type: string, character_id: string, x?: int, y?: int, facing?: string}  $step
     * @return array{type: string, payload: array}|null
     */
    private function resolveScript(array $state, array $step): ?array
    {
        $unit = collect($state['units'])->first(
            fn ($candidate) => $candidate['owner_id'] === self::ID
                && $candidate['character_id'] === ($step['character_id'] ?? null)
                && $candidate['hp'] > 0
        );
        if (! $unit) {
            return null;
        }
        $payload = ['unit_id' => $unit['id']];
        if (($step['type'] ?? '') === 'move') {
            $payload['x'] = $step['x'] ?? null;
            $payload['y'] = $step['y'] ?? null;
        }
        if (($step['type'] ?? '') === 'face') {
            $payload['facing'] = $step['facing'] ?? null;
        }

        return ['type' => $step['type'], 'payload' => $payload];
    }

    private function scriptSatisfied(array $state, array $command): bool
    {
        $unit = collect($state['units'])->firstWhere('id', $command['payload']['unit_id'] ?? null);
        if (! $unit) {
            return false;
        }
        if ($command['type'] === 'move') {
            return $unit['x'] === ($command['payload']['x'] ?? null) && $unit['y'] === ($command['payload']['y'] ?? null);
        }
        if ($command['type'] === 'face') {
            return $unit['facing'] === ($command['payload']['facing'] ?? null);
        }

        return false;
    }

    private function simulate(array $state, array $command): ?array
    {
        try {
            return $this->simulation->apply($state, self::ID, $command['type'], $command['payload']);
        } catch (GameRuleException) {
            return null;
        }
    }

    private function material(array $state): float
    {
        $value = 0;
        foreach ($state['units'] as $unit) {
            $sign = $unit['owner_id'] === self::ID ? 1 : -1;
            $value += $sign * ($unit['hp'] + ($unit['hp'] > 0 ? 55 : 0));
            if ($unit['hp'] > 0) {
                $value += $sign * (min(20, $unit['mana']) * 0.15
                    + ($unit['statuses']['ward'] ?? 0) * 3
                    - ($unit['statuses']['burn'] ?? 0) * 6
                    - ($unit['statuses']['stun'] ?? 0) * 12
                    - ($unit['statuses']['root'] ?? 0) * 3);
            }
        }

        return $value;
    }

    private function positionScore(array $state, array $unit): float
    {
        $enemies = array_filter($state['units'], fn ($u) => $u['owner_id'] !== self::ID && $u['hp'] > 0);
        if (! $enemies) {
            return 0;
        }
        $distance = min(array_map(fn ($u) => abs($u['x'] - $unit['x']) + abs($u['y'] - $unit['y']), $enemies));
        $range = CharacterCatalog::get($unit['character_id'])['range'];
        $score = -max(0, $distance - $range) * 8;
        foreach ($enemies as $enemy) {
            if (abs($enemy['x'] - $unit['x']) + abs($enemy['y'] - $unit['y']) <= CharacterCatalog::get($enemy['character_id'])['range']) {
                $score -= $unit['hp'] < $unit['max_hp'] / 3 ? 12 : 2;
            }
        }

        return $score;
    }
}
