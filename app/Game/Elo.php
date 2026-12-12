<?php

namespace App\Game;

final class Elo
{
    public const PLACEMENTS = 10;

    public static function winChance(int $rating, int $opponent): float
    {
        return 1 / (1 + 10 ** (($opponent - $rating) / 400));
    }

    /** Both sides exchange the same points, including during placement. */
    public static function gain(int $winner, int $loser): int
    {
        return min($loser, (int) round(32 * (1 - self::winChance($winner, $loser))));
    }
}
