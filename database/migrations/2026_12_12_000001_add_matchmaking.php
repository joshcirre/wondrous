<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('match_tickets', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('pool', 12);
            $table->unsignedInteger('rating');
            $table->string('rematch_of')->nullable()->index();
            $table->timestamp('queued_at');
            $table->timestamp('seen_at')->index();
            $table->ulid('proposal')->nullable()->index();
            $table->timestamp('respond_by')->nullable()->index();
            $table->timestamp('accepted_at')->nullable();
            $table->index(['pool', 'rating']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->unsignedInteger('ranked_games')->default(0);
            $table->unsignedInteger('ranked_wins')->default(0);
        });
        // Preserve every player's existing Elo. Only previously scored matches count for placement.
        $results = [];
        DB::table('games')->where('ranked', true)->where('phase', 'finished')
            ->where('mode', 'multiplayer')->where('time_control', 'live')
            ->select('id', 'state')->chunkById(100, function ($rows) use (&$results) {
                foreach ($rows as $row) {
                    $state = json_decode($row->state, true);
                    foreach ($state['rewards'] ?? [] as $id => $reward) {
                        if (isset($reward['rating_delta'])) {
                            $results[$id] ??= ['ranked_games' => 0, 'ranked_wins' => 0];
                            $results[$id]['ranked_games']++;
                            $results[$id]['ranked_wins'] += (int) ($state['winner_id'] == $id);
                        }
                    }
                }
            });
        foreach ($results as $id => $record) {
            DB::table('users')->where('id', $id)->update($record);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('match_tickets');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['ranked_games', 'ranked_wins']));
    }
};
