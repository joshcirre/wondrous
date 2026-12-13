<?php

namespace Tests\Unit;

use App\Game\CharacterCatalog;
use App\Game\ComputerOpponent;
use App\Game\Formation;
use App\Game\GameEngine;
use App\Game\GameRuleException;
use App\Game\Tactics\Lesson;
use PHPUnit\Framework\TestCase;
use Random\Engine\Mt19937;
use Random\Randomizer;

class FootmenTest extends TestCase
{
    private GameEngine $engine;

    protected function setUp(): void
    {
        parent::setUp();
        $this->engine = new GameEngine(fn ($min) => $min);
    }

    private function draft(): array
    {
        return $this->engine->apply($this->engine->create(1, 'Blue', ['druid']), 2, 'join', ['id' => 2, 'name' => 'Red']);
    }

    private function pick(array $state): array
    {
        $owner = $state['turn_player_id'];
        $offers = $state['offers'][$owner];
        self::assertCount(3, array_unique($offers));
        self::assertNotContains('footman', $offers);

        return $this->engine->apply($state, $owner, 'draft', ['character_id' => $offers[0]]);
    }

    private function deploy(): array
    {
        $state = $this->draft();
        for ($n = 0; $n < 8; $n++) {
            self::assertSame('draft', $state['phase']);
            self::assertSame(1 + ($n % 2), $state['turn_player_id']);
            $state = $this->pick($state);
        }

        return $state;
    }

    public function test_four_unique_picks_add_two_fixed_independent_soldiers_to_each_formation(): void
    {
        $s = $this->deploy();
        self::assertSame('deployment', $s['phase']);
        self::assertCount(12, array_unique(array_column($s['units'], 'id')));
        self::assertSame('druid', $s['draft_picks'][1][0]);
        self::assertCount(12, CharacterCatalog::champions());
        self::assertNull(CharacterCatalog::get('footman')['skill']);
        foreach ([1, 2] as $player) {
            self::assertCount(4, array_unique($s['draft_picks'][$player]));
            self::assertSame([], $s['offers'][$player]);
            foreach (['draft_picks', 'pool', 'reward_candidates'] as $field) {
                self::assertNotContains('footman', $s[$field][$player]);
            }
            $own = array_values(array_filter($s['units'], fn ($u) => $u['owner_id'] === $player));
            self::assertSame([...$s['draft_picks'][$player], 'footman', 'footman'], array_column($own, 'character_id'));
            self::assertSame([2, 3, 4, 5, 3, 4], array_column($own, 'x'));
            self::assertSame($player === 1 ? [7, 7, 7, 7, 6, 6] : [0, 0, 0, 0, 1, 1], array_column($own, 'y'));
            self::assertSame([$player.'-footman-1', $player.'-footman-2'], array_column(array_slice($own, 4), 'id'));
        }
        $swapped = $this->engine->apply($s, 1, 'deploy', ['unit_id' => '1-footman-2', 'x' => 3, 'y' => 6]);
        $units = array_column($swapped['units'], null, 'id');
        self::assertSame(4, $units['1-footman-1']['x']);
        self::assertSame(3, $units['1-footman-2']['x']);
        self::assertSame(3, $units['2-footman-1']['x']);
    }

    public function test_old_draft_already_past_four_picks_finishes_with_the_original_six_champions(): void
    {
        $s = $this->draft();
        unset($s['rules']['footmen']);
        for ($i = 0; $i < 10; $i++) {
            $s = $this->pick($s);
        }
        $resumed = json_decode(json_encode($s), true);
        self::assertSame('draft', $resumed['phase']);
        $s = $this->pick($this->pick($resumed));
        self::assertSame('deployment', $s['phase']);
        self::assertCount(6, $s['draft_picks'][1]);
        self::assertCount(6, $s['draft_picks'][2]);
        self::assertNotContains('footman', array_column($s['units'], 'character_id'));
    }

    public function test_a_client_cannot_add_a_third_footman_or_any_duplicate_champion(): void
    {
        $s = $this->pick($this->pick($this->draft()));
        foreach (['footman', $s['draft_picks'][1][0]] as $id) {
            try {
                $this->engine->apply($s, 1, 'draft', ['character_id' => $id]);
                self::fail("Allowed $id to be drafted");
            } catch (GameRuleException $error) {
                self::assertStringContainsString('current offers', $error->getMessage());
            }
        }
        $this->expectException(GameRuleException::class);
        $this->engine->create(1, 'Blue', ['footman']);
    }

    private function pincer(): array
    {
        $s = $this->draft();
        $s['phase'] = 'battle';
        $s['turn_number'] = 11;
        $s['units'] = [
            ...Formation::squad([
                ['character_id' => 'footman', 'x' => 2, 'y' => 3, 'facing' => 'east'],
                ['character_id' => 'footman', 'x' => 4, 'y' => 3, 'facing' => 'west'],
            ], 1),
            ...Formation::squad([['character_id' => 'warden', 'x' => 3, 'y' => 3, 'facing' => 'north']], 2),
        ];

        return $s;
    }

    public function test_blocking_one_footman_exposes_a_certain_rear_strike_to_the_other_only_after_the_enemy_turn(): void
    {
        $s = $this->pincer();
        $first = ['unit_id' => '1-footman-1', 'target_id' => '2-warden'];
        $second = ['unit_id' => '1-footman-2', 'target_id' => '2-warden'];
        $opening = $this->engine->options($s, 1)['units'];
        self::assertSame(80, $opening['1-footman-1']['attack'][0]['land_chance']);
        $s = $this->engine->apply($s, 1, 'attack', $first);
        self::assertSame('block', $s['last_action']['outcome']);
        self::assertSame('west', $s['units'][2]['facing']);
        self::assertFalse($this->engine->options($s, 1)['units']['1-footman-2']['can_activate']);
        $s = $this->engine->apply($s, 1, 'end_turn', $first + ['facing' => 'north']);
        self::assertSame(2, $s['turn_player_id']);
        self::assertSame('north', $s['units'][0]['facing']);
        self::assertSame('west', $s['units'][1]['facing']);
        $escape = $this->engine->apply($s, 2, 'face', ['unit_id' => '2-warden', 'facing' => 'east']);
        $escape = $this->engine->apply($escape, 2, 'end_turn');
        self::assertSame(60, $this->engine->options($escape, 1)['units']['1-footman-2']['attack'][0]['land_chance']);
        $s = $this->engine->apply($s, 2, 'end_turn');
        $reply = $this->engine->options($s, 1)['units'];
        self::assertSame('recovering', $reply['1-footman-1']['reason_code']);
        self::assertTrue($reply['1-footman-2']['can_activate']);
        self::assertSame(100, $reply['1-footman-2']['attack'][0]['land_chance']);
        $s['units'][2]['hp'] = 15;
        $hit = $this->engine->apply($s, 1, 'attack', $second);
        self::assertSame('finished', $hit['phase']);
        self::assertSame(1, $hit['winner_id']);
        self::assertSame('rear', $hit['last_action']['side']);
        self::assertNull($hit['last_action']['roll']['hit_roll']);
        self::assertNull($hit['last_action']['roll']['block_roll']);
        self::assertSame(15, $hit['last_action']['damage']);
        self::assertSame('1-footman-2', $hit['events'][0]['unit_id']);
    }

    public function test_footmen_have_no_cast_and_no_mana_even_after_a_rally(): void
    {
        $s = $this->pincer();
        $s['units'][] = Formation::squad([['character_id' => 'herald', 'x' => 0, 'y' => 1, 'facing' => 'east']], 1)[0];
        $s['units'][1]['hp'] -= 23;
        $s = $this->engine->apply($s, 1, 'skill', ['unit_id' => '1-herald']);
        self::assertSame(69, $s['units'][1]['hp']);
        $s = $this->engine->apply($this->engine->apply($s, 1, 'end_turn'), 2, 'end_turn');
        foreach ([0, 1] as $i) {
            self::assertSame('Footman', Lesson::name($s['units'][$i]));
            self::assertSame(0, $s['units'][$i]['mana']);
            $options = $this->engine->options($s, 1)['units'][$s['units'][$i]['id']];
            self::assertSame([], $options['skill']['targets']);
            self::assertFalse($options['skill']['usable']);
        }
        $this->expectException(GameRuleException::class);
        $this->expectExceptionMessage('Footmen have no special');
        $this->engine->apply($s, 1, 'skill', ['unit_id' => '1-footman-1', 'target_id' => '2-warden']);
    }

    public function test_two_teams_with_a_cleric_and_druid_can_finish_instead_of_healing_forever(): void
    {
        // This exact matchup reached a thousand turns in computer playtests.
        $rng = new Randomizer(new Mt19937(96372));
        $engine = new GameEngine($rng->getInt(...));
        $bot = new ComputerOpponent;
        $state = $engine->apply($engine->create(1, 'Blue'), -1, 'join', ['id' => -1, 'name' => 'Red']);
        $state['draft_picks'] = [
            1 => ['arcanist', 'druid', 'frostweaver', 'cleric'],
            -1 => ['pikeman', 'cleric', 'arcanist', 'druid'],
        ];
        $state['phase'] = 'deployment';
        $state['units'] = Formation::deploy($state);
        $state = $engine->apply($engine->apply($state, 1, 'ready'), -1, 'ready');
        for ($step = 0; $step < 500 && $state['phase'] === 'battle'; $step++) {
            $actor = $state['turn_player_id'];
            // The bot plays seat -1. Relabel owners only in the copy used to choose its move.
            $view = $state;
            if ($actor === 1) {
                $view['turn_player_id'] = $view['host_id'] = -1;
                foreach ($view['players'] as $i => $player) {
                    $view['players'][$i]['id'] = -$player['id'];
                }
                foreach ($view['units'] as $i => $unit) {
                    $view['units'][$i]['owner_id'] = -$unit['owner_id'];
                }
            }
            $command = $bot->choose($view);
            $state = $engine->apply($state, $actor, $command['type'], $command['payload']);
        }
        self::assertSame('finished', $state['phase']);
        self::assertSame('elimination', $state['finish_reason']);
    }

    public function test_the_computer_can_field_melee_champions_behind_the_pair_without_swapping_in_a_loop(): void
    {
        $bot = new ComputerOpponent;
        $state = $this->engine->apply($this->engine->create(1, 'You'), -1, 'join', ['id' => -1, 'name' => 'CPU']);
        foreach (['knight', 'warden', 'rogue', 'pikeman'] as $id) {
            foreach ([1, -1] as $seat) {
                $state['offers'][$seat] = [$id];
                $state = $this->engine->apply($state, $seat, 'draft', ['character_id' => $id]);
            }
        }
        foreach ($bot->respond($this->engine, $state) as [, $next]) {
            $state = $next;
        }
        self::assertSame([-1], $state['ready']);
        self::assertCount(12, array_unique(array_map(fn ($u) => $u['x'].','.$u['y'], $state['units'])));
        self::assertSame(1, array_column($state['units'], null, 'id')['-1-footman-2']['y']);
    }
}
