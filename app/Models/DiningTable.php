<?php

namespace App\Models;

use Database\Factories\DiningTableFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[Fillable(['table_number', 'static_qr_code', 'qr_code_token', 'status'])]
class DiningTable extends Model
{
    /** @use HasFactory<DiningTableFactory> */
    use HasFactory;

    /**
     * Ensure every dining table has both a permanent static QR code and an initial session token.
     */
    protected static function booted(): void
    {
        static::creating(function (DiningTable $table): void {
            if (empty($table->static_qr_code)) {
                $table->static_qr_code = 'TBL-'.strtoupper(Str::random(10));
            }
            if (empty($table->qr_code_token)) {
                $table->qr_code_token = Str::random(32);
            }
        });
    }

    /**
     * Get orders associated with this dining table.
     *
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'table_id');
    }
}
