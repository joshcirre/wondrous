<?php

namespace App\Game\Tactics;

use App\Game\CharacterCatalog;
use App\Game\Formation;
use App\Game\GameEngine;
use LogicException;

/** Short, replayable positions. Scripted rolls are private to the exercise. */
final class Challenges
{
    private GameEngine $engine;

    public function __construct()
    {
        $this->engine = new GameEngine(fn (int $minimum) => $minimum);
    }

    public function all(): array
    {
        return [$this->passage(), $this->guard(), $this->backstab(), $this->root(), $this->swap(), $this->line()];
    }

    private function position(int $turn, array $units): array
    {
        $board = $this->engine->apply($this->engine->create(1, 'Blue'), 2, 'join', ['id' => 2, 'name' => 'Red']);

        return array_replace($board, [
            'phase' => 'battle', 'turn_number' => $turn, 'turn_player_id' => 1, 'mode' => 'practice',
            'units' => $units, 'ready' => [1, 2], 'log' => [], 'events' => [],
        ]);
    }

    private function piece(int $owner, string $kind, string $square, string $direction, ?int $hp = null, int $rest = 0): array
    {
        $c = CharacterCatalog::get($kind);

        return [
            'owner_id' => $owner, 'character_id' => $kind, 'id' => $owner.'-'.$kind,
            ...$this->tile($square), 'facing' => $direction, 'hp' => $hp ?? $c['hp'], 'max_hp' => $c['hp'],
            'mana' => $c['mana'], 'max_mana' => $c['mana'], 'recovery' => $rest, 'cooldown' => 0, 'statuses' => [],
        ];
    }

    private function tile(string $square): array
    {
        return ['x' => ord($square[0]) - 65, 'y' => 8 - (int) $square[1]];
    }

    private function move(array $state, string $id, string $square): array
    {
        return $this->engine->apply($state, $state['turn_player_id'], 'move', ['unit_id' => $id] + $this->tile($square));
    }

    private function strike(array $state, string $id, string $target, string $action = 'skill'): array
    {
        return $this->engine->apply($state, $state['turn_player_id'], $action, ['unit_id' => $id, 'target_id' => $target]);
    }

    private function handoff(array $state): array
    {
        return $this->engine->apply($state, $state['turn_player_id'], 'end_turn', []);
    }

    /** Even a resting Footman holds a square. Test every legal approach to the Ranger. */
    private function line(): array
    {
        $pair = Formation::squad([
            ['character_id' => 'footman', 'facing' => 'north', ...$this->tile('C1')],
            ['character_id' => 'footman', 'facing' => 'west', ...$this->tile('E3')],
        ], 1);
        $pair[0]['recovery'] = 1;
        $soldier = $pair[1]['id'];
        $ranger = $this->piece(1, 'ranger', 'D1', 'north', 24);
        $rogue = $this->piece(2, 'rogue', 'B3', 'east');
        $state = $this->position(13, [...$pair, $ranger, $rogue]);
        $choices = [];
        foreach (['C2', 'D2', 'E2'] as $square) {
            $moved = $this->move($state, $soldier, $square);
            $reply = $this->handoff($moved);
            $moves = $this->engine->options($reply, 2)['units'][$rogue['id']]['moves'];
            $opening = array_find($moves, fn ($m) => abs($m['x'] - $ranger['x']) + abs($m['y'] - $ranger['y']) === 1);
            $events = $moved['events'];
            if ($opening) {
                $approach = $this->move($reply, $rogue['id'], Lesson::square($opening));
                $reply = $this->strike($approach, $rogue['id'], $ranger['id']);
                array_push($events, ...$approach['events'], ...$reply['events']);
            }
            $choices[] = Lesson::choice($square, ! $opening, $opening ? 'A gap in the line' : 'Ranger safe!',
                $opening ? 'The Rogue slipped through '.Lesson::square($opening).' to reach your Ranger.'
                    : 'Your Footmen cover C1 and D2. The only other way in, E1, is five steps away.',
                $reply, $events);
        }

        return Lesson::position($state, $soldier, $rogue['id'], 'move', 'Hold the line',
            'Move the ready Footman to keep the Rogue away from your Ranger.',
            'Your resting Footman still guards C1. The Rogue can move four squares.', $choices);
    }

    private function passage(): array
    {
        $state = $this->position(1, [
            $this->piece(1, 'rogue', 'D3', 'north'),
            $this->piece(1, 'cleric', 'D4', 'east'),
            $this->piece(2, 'warden', 'D6', 'north', 18),
        ]);
        $choices = [];
        foreach (['C6', 'D5', 'E6'] as $square) {
            $moved = $this->move($state, '1-rogue', $square);
            $result = $this->strike($moved, '1-rogue', '2-warden', 'attack');
            $solved = $result['last_action']['side'] === 'rear';
            $choices[] = Lesson::choice($square, $solved, $solved ? 'Certain hit!' : 'Side block',
                $solved ? 'The Cleric stepped aside. Your Rogue hit from behind for 18.'
                    : 'The Warden blocked this time. A side strike has a 76% chance to land.',
                $result, [...$moved['events'], ...$result['events']]);
        }

        return Lesson::position($state, '1-rogue', '2-warden', 'move', 'Through the line',
            'Move the Rogue for a guaranteed hit on the Warden.',
            'The Warden faces up. You can walk through your Cleric to reach his back.', $choices);
    }

    private function guard(): array
    {
        $start = $this->position(7, [
            $this->piece(1, 'warden', 'D5', 'north', 20),
            $this->piece(2, 'knight', 'E5', 'west'),
        ]);
        $last = $this->strike($start, '1-warden', '2-knight', 'attack');
        $before = $this->handoff($last);
        $after = (new GameEngine(static fn () => 30))->apply($before, 2, 'attack',
            ['unit_id' => '2-knight', 'target_id' => '1-warden']);
        $history = [];
        TurnHistory::capture($history, 1, $start, $last, $before, $after);
        $lesson = (new LossLesson)->find($history) ?? throw new LogicException('Guard exercise has no solution.');
        $lesson['title'] = 'Stand your ground';
        $lesson['prompt'] = 'Your Warden just attacked. Face the Knight to block this roll.';
        $lesson['hint'] = 'The roll is 30. The Warden blocks 40% in front and 20% to either side.';
        unset($lesson['original']);

        return $lesson;
    }

    private function backstab(): array
    {
        $start = $this->position(19, [
            $this->piece(1, 'rogue', 'C3', 'north'),
            $this->piece(1, 'knight', 'E5', 'west'),
            $this->piece(2, 'warden', 'D5', 'north', 44, 1),
            $this->piece(2, 'frostweaver', 'G5', 'south'),
        ]);
        $pivot = $this->strike($start, '1-knight', '2-warden', 'attack');
        $temp = $this->strike($this->handoff($pivot), '2-frostweaver', '1-knight');
        $state = $this->handoff($temp);
        $choices = [];
        foreach (['C5', 'D4', 'D6'] as $square) {
            $moved = $this->move($state, '1-rogue', $square);
            $result = $this->strike($moved, '1-rogue', '2-warden');
            $solved = $result['units'][2]['hp'] === 0;
            $choices[] = Lesson::choice($square, $solved, $solved ? 'Perfect Backstab!' : '12 HP left',
                $solved ? 'From behind, Backstab deals up to 52. The Warden had 44 HP.'
                    : 'Side attacks deal 32. Look where the Warden turned after blocking.',
                $result, [...$moved['events'], ...$result['events']]);
        }

        return Lesson::position($state, '1-rogue', '2-warden', 'move', 'After the block',
            'The Warden turned to block. Where can the Rogue finish him?',
            'He turned toward the Knight on his right. Backstab from his left.', $choices) + [
                'original' => [
                    'turn' => 19, 'before' => $start['units'], 'units' => $pivot['units'], 'events' => $pivot['events'],
                    'detail' => 'The Warden blocked and turned east. His back now faces west.',
                ],
            ];
    }

    private function defense(string $square): array
    {
        return $this->position(20, [
            $this->piece(1, 'frostweaver', $square, 'south'),
            $this->piece(1, 'warden', 'D5', 'east', 44, 1),
            $this->piece(2, 'rogue', 'C3', 'north'),
            $this->piece(2, 'knight', 'E5', 'west', rest: 1),
        ]);
    }

    private function root(): array
    {
        $state = $this->defense('F4');
        $choices = [];
        foreach (['2-rogue', '2-knight'] as $target) {
            $frozen = $this->strike($state, '1-frostweaver', $target);
            $next = $this->handoff($frozen);
            $events = $frozen['events'];
            $options = $this->engine->options($next, 2)['units']['2-rogue'];
            $solved = ! $options['moves'] && ! $options['attack'] && ! $options['skill']['usable'];
            if (! $solved) {
                $move = $this->move($next, '2-rogue', 'C5');
                $next = $this->strike($move, '2-rogue', '1-warden');
                array_push($events, ...$move['events'], ...$next['events']);
            }
            $choices[] = Lesson::choice(Lesson::square(array_column($state['units'], null, 'id')[$target]), $solved,
                $solved ? 'Threat stopped!' : 'The Rogue slips by',
                $solved ? 'Winter Chains keeps the Rogue out of reach. The Knight was already resting.'
                    : 'The Knight was resting. The Rogue still had a path to Backstab.',
                $next, $events);
        }

        return Lesson::position($state, '1-frostweaver', '1-warden', 'target', 'Defend the Warden',
            'Tap the enemy your Frost Weaver should freeze.',
            'Look for the rest symbol. Which enemy can move next?', $choices);
    }

    /** Experimental variant confined to this puzzle. No live command accepts this spell. */
    private function swap(): array
    {
        $state = $this->defense('G5');
        $state['units'][] = $this->piece(1, 'ranger', 'F6', 'south');
        $choices = [];
        foreach ([1, 4] as $target) {
            $exchange = $state;
            foreach (['x', 'y'] as $axis) {
                $exchange['units'][0][$axis] = $state['units'][$target][$axis];
                $exchange['units'][$target][$axis] = $state['units'][0][$axis];
            }
            $exchange['units'][0]['mana'] -= 20;
            $exchange['units'][0]['recovery'] = 2;
            $exchange['units'][0]['cooldown'] = 3;
            $exchange['active_unit_id'] = '1-frostweaver';
            $exchange['acted'] = $exchange['moved'] = true;
            $next = $this->handoff($exchange);
            $save = $target === 1;
            $move = $this->move($next, '2-rogue', $save ? 'D6' : 'C5');
            $result = $this->strike($move, '2-rogue', $save ? '1-frostweaver' : '1-warden');
            $solved = $result['units'][0]['hp'] > 0 && $result['units'][1]['hp'] > 0;
            $choices[] = Lesson::choice(Lesson::square($state['units'][$target]), $solved,
                $solved ? 'Both survive!' : 'The Warden falls',
                $solved ? 'The Warden escapes. The Weaver takes the hit and survives on 32 HP.'
                    : 'The Rogue can still reach the Warden’s back.',
                $result, [...$move['events'], ...$result['events']]) + ['swap' => ['1-frostweaver', $state['units'][$target]['id']]];
        }

        return Lesson::position($state, '1-frostweaver', '2-rogue', 'target', 'Glacial Swap',
            'Try a new spell. Swap the Weaver with an ally so everyone survives.',
            'The Rogue can deal 52 from behind. The Warden has 44 HP. The Weaver has 84.', $choices) + ['experimental' => true];
    }
}
