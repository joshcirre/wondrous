<?php

namespace App\Game\Tactics;

use App\Game\CharacterCatalog;
use App\Game\GameEngine;
use App\Game\GameRuleException;

/** Find one decision that changes an immediate threat, never claim it would win the whole match. */
final class LossLesson
{
    private GameEngine $engine;

    public function __construct()
    {
        // Private dry runs cannot advance the live combat RNG.
        $this->engine = new GameEngine(fn (int $min, int $max) => $max === 100 ? 50 : $min);
    }

    public function find(array $history): ?array
    {
        foreach (array_reverse($history['losses'] ?? []) as $loss) {
            $units = array_column($loss['start']['units'], null, 'id');
            $attacker = $units[$loss['events'][0]['unit_id']] ?? null;
            $victim = $units[$loss['victim']] ?? null;
            if (! $victim || ! $attacker) {
                continue;
            }
            try {
                $lesson = $this->guard($loss, $victim, $attacker);
                if (! $lesson) {
                    $start = $loss['start'];
                    $options = $this->engine->options($start, $victim['owner_id'])['units'];
                    $lesson = $this->intercept($start, $attacker, $options)
                        ?? $this->escape($start, $victim, $attacker, $options[$victim['id']]['moves'] ?? []);
                }
            } catch (GameRuleException) {
                // A historical action may have become illegal under a later ruleset.
                continue;
            }
            if ($lesson) {
                $lesson['original'] = [
                    'turn' => $loss['before']['turn_number'],
                    'before' => $loss['before']['units'], 'units' => $loss['after'], 'events' => $loss['events'],
                    'detail' => 'Their '.Lesson::name($attacker).' defeated your '.Lesson::name($victim).'.',
                ];

                return $lesson;
            }
        }

        return null;
    }

    /** Hold the recorded attack and rolls fixed. Only the defender's final direction may differ. */
    private function guard(array $loss, array $victim, array $attacker): ?array
    {
        $hit = $loss['events'][0];
        $basic = $hit['type'] === 'attack';
        $end = $loss['handoff'];
        if ((! $basic && $attacker['character_id'] !== 'rogue') ||
            ($end['active_unit_id'] !== null && $end['active_unit_id'] !== $victim['id'])) {
            return null;
        }
        $before = $loss['before'];
        $index = array_search($victim['id'], array_column($before['units'], 'id'), true);
        $recorded = $before['units'][$index];
        $payload = ['unit_id' => $attacker['id'], 'target_id' => $victim['id']];
        $choices = [];
        foreach (['north', 'east', 'south', 'west'] as $facing) {
            $guard = ['unit_id' => $victim['id'], 'facing' => $facing];
            try {
                $this->engine->apply($end, $victim['owner_id'], 'face', $guard);
            } catch (GameRuleException) {
                return null;
            }
            $position = $before;
            $position['units'][$index]['facing'] = $facing;
            $rolls = [$hit['roll']['hit_roll'] ?? null, $hit['roll']['block_roll'] ?? null];
            if ($basic && (! is_int($rolls[0]) || ! is_int($rolls[1]))) {
                return null;
            }
            $replay = new GameEngine(static function () use (&$rolls) {
                return array_shift($rolls);
            });
            $result = $replay->apply($position, $attacker['owner_id'], $hit['type'], $payload);
            $survived = $result['units'][$index]['hp'] > 0;
            if ($facing === $recorded['facing'] && $survived) {
                return null;
            }
            $events = [['type' => 'face', 'unit_id' => $victim['id'], 'owner_id' => $victim['owner_id'],
                'from' => $recorded['facing'], 'to' => $facing], ...$result['events']];
            if ($basic) {
                $chance = $result['last_action']['roll']['block_chance'];
                $detail = "With the same roll, {$chance}% block ".($survived ? 'stops the hit.' : 'lets the hit through.');
            } else {
                $detail = $survived ? 'Backstab loses its rear bonus. You survive on '.$result['units'][$index]['hp'].' HP.'
                    : 'A rear Backstab can deal 52 damage. Face the Rogue to remove the bonus.';
            }
            $choices[] = Lesson::choice($facing, $survived, $survived ? 'Guard held!' : 'Exposed', $detail, $result, $events);
        }
        if (! array_any($choices, fn ($c) => $c['solved'])) {
            return null;
        }

        // Show the actual point of impact so the attacker is visible even if it moved.
        $end['units'] = $before['units'];
        $enemy = Lesson::name($attacker);

        return Lesson::position($end, $victim['id'], $attacker['id'], 'face', 'Save your '.Lesson::name($victim),
            $basic ? "Which way would you face to block this {$enemy}’s hit?" : 'Turn to survive the Rogue’s Backstab.',
            $basic ? 'Face the attacker to give your guard its best chance.' : 'Backstab only gets its bonus from directly behind.', $choices);
    }

    /** A ready special must actually stop the opponent. Misses, lucky basics and hoped-for follow-ups never qualify. */
    private function intercept(array $start, array $attacker, array $options): ?array
    {
        $viewer = $start['turn_player_id'];
        $enemy = Lesson::name($attacker);
        $index = array_search($attacker['id'], array_column($start['units'], 'id'), true);
        foreach ($start['units'] as $unit) {
            $moves = $options[$unit['id']]['moves'] ?? [];
            if (count($moves) < 2 || $unit['cooldown'] > 0) {
                continue;
            }
            $skill = CharacterCatalog::get($unit['character_id'])['skill'];
            if ($skill['target'] !== 'enemy' || $unit['mana'] < $skill['cost']) {
                continue;
            }
            $cast = ['unit_id' => $unit['id'], 'target_id' => $attacker['id']];
            $knight = $unit['character_id'] === 'knight';
            $stops = static fn ($u) => $u['hp'] <= 0 || ($u['statuses']['stun'] ?? 0) > 0;
            // Never teach a needless move when the same cast already works in place.
            if (array_any($options[$unit['id']]['skill']['targets'], fn ($t) => $t['target_id'] === $attacker['id'] && ($knight || $t['lethal']))) {
                continue;
            }
            $choices = [];
            foreach ($moves as $move) {
                $distance = self::distance($move, $attacker);
                if ($distance > $skill['range'] + 1) {
                    continue;
                }
                $moved = $this->engine->apply($start, $viewer, 'move', ['unit_id' => $unit['id']] + $move);
                $tile = Lesson::square($move);
                if ($distance > $skill['range']) {
                    $choices[] = Lesson::choice($tile, false, 'One tile short', $skill['name'].' reaches '.$skill['range'].'. The '.$enemy.' is '.$distance.' tiles away.', $moved);

                    continue;
                }
                try {
                    $result = $this->engine->apply($moved, $viewer, 'skill', $cast);
                } catch (GameRuleException) {
                    continue 2;
                }
                $target = $result['units'][$index];
                $solved = $stops($target);
                $amount = $result['last_action']['amounts'][$target['id']];
                $detail = $target['hp'] <= 0 ? $skill['name']." takes the {$enemy}’s last $amount HP."
                    : ($solved ? "Shield Bash stuns the $enemy for the next turn." : "The $enemy survives on ".$target['hp'].' HP.');
                $choices[] = Lesson::choice($tile, $solved, $solved ? 'Threat stopped!' : 'Still standing', $detail, $result, [...$moved['events'], ...$result['events']]);
            }
            $choices = Lesson::shortlist($choices);
            if ($choices) {
                return Lesson::position($start, $unit['id'], $attacker['id'], 'move', "Stop their $enemy",
                    'Move your '.Lesson::name($unit).' to set up '.$skill['name'].'.',
                    $unit['character_id'] === 'rogue' ? 'Backstab deals 52 damage from behind.' : 'Count across and down. Your special reaches '.$skill['range'].' tiles.', $choices);
            }
        }

        return null;
    }

    /** A safe tile must beat every legal pursuit by this champion, including a ready special. */
    private function escape(array $start, array $victim, array $attacker, array $moves): ?array
    {
        if (count($moves) < 2) {
            return null;
        }
        $viewer = $victim['owner_id'];
        $enemy = Lesson::name($attacker);
        $choices = [];
        $seen = [0, 0];
        usort($moves, fn ($a, $b) => self::distance($b, $attacker) <=> self::distance($a, $attacker));
        foreach ($moves as $move) {
            $moved = $this->engine->apply($start, $viewer, 'move', ['unit_id' => $victim['id']] + $move);
            $reply = $this->engine->apply($moved, $viewer, 'end_turn');
            if ($reply['phase'] !== 'battle' || ! array_any($reply['units'], fn ($u) => $u['id'] === $victim['id'] && $u['hp'] > 0)) {
                continue;
            }
            $origin = $this->pursuit($reply, $attacker, $victim, $move);
            $safe = $origin === null;
            if ($seen[(int) $safe]++ < ($safe ? 1 : 2)) {
                $detail = $safe ? "Even after moving, their $enemy can’t reach you."
                    : "Their $enemy can still reach you from ".Lesson::square($origin).'.';
                $choices[] = Lesson::choice(Lesson::square($move), $safe, $safe ? 'Out of reach!' : 'Still in range', $detail, $moved);
            }
            if ($seen[0] >= 2 && $seen[1]) {
                break;
            }
        }
        $choices = Lesson::shortlist($choices);

        return $choices ? Lesson::position($start, $victim['id'], $attacker['id'], 'move', 'Save your '.Lesson::name($victim),
            "Which tile stays out of the {$enemy}’s reach after it moves?", 'Count the enemy’s movement plus its longest ready attack.', $choices) : null;
    }

    private function pursuit(array $reply, array $attacker, array $victim, array $tile): ?array
    {
        $actor = $attacker['owner_id'];
        $c = CharacterCatalog::get($attacker['character_id']);
        $range = max($c['range'], $c['skill']['target'] === 'enemy' ? $c['skill']['range'] : 0);
        if (self::distance($attacker, $tile) > $c['move'] + $range) {
            return null;
        }
        $payload = ['unit_id' => $attacker['id'], 'target_id' => $victim['id']];
        $options = $this->engine->options($reply, $actor)['units'][$attacker['id']];
        foreach ([$attacker, ...$options['moves']] as $origin) {
            if (self::distance($origin, $tile) > $range) {
                continue;
            }
            $position = $origin === $attacker ? $reply : $this->engine->apply($reply, $actor, 'move', $payload + $origin);
            foreach (['attack', 'skill'] as $type) {
                if ($type === 'skill' && $c['skill']['target'] !== 'enemy') {
                    continue;
                }
                try {
                    $this->engine->apply($position, $actor, $type, $payload);

                    return $origin;
                } catch (GameRuleException) {
                    // Try the next attack or origin. Distance alone cannot establish legal reach.
                }
            }
        }

        return null;
    }

    private static function distance(array $a, array $b): int
    {
        return abs($a['x'] - $b['x']) + abs($a['y'] - $b['y']);
    }
}
