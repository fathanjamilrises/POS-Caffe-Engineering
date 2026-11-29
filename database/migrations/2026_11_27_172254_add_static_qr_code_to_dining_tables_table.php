<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('dining_tables', function (Blueprint $table): void {
            $table->string('static_qr_code', 64)->nullable()->unique()->after('table_number');
        });

        // Backfill permanent static QR codes for existing tables
        DB::table('dining_tables')->whereNull('static_qr_code')->get(['id'])->each(function ($row): void {
            DB::table('dining_tables')
                ->where('id', $row->id)
                ->update(['static_qr_code' => 'TBL-'.strtoupper(Str::random(10))]);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('dining_tables', function (Blueprint $table): void {
            $table->dropUnique(['static_qr_code']);
            $table->dropColumn('static_qr_code');
        });
    }
};
