<?php

namespace Tests\Feature;

use App\Models\CashierShift;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminShiftEditTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_configure_cashier_default_opening_cash_and_cashier_uses_it(): void
    {
        $admin = User::factory()->create([
            'username' => 'admin_modal_test',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $cashier = User::factory()->create([
            'username' => 'kasir_modal_test',
            'role' => 'kasir',
            'is_active' => true,
            'default_opening_cash' => 200000,
        ]);

        // Admin sets custom modal for this cashier
        $this->actingAs($admin)->put("/admin/users/{$cashier->id}", [
            'full_name' => $cashier->full_name,
            'username' => $cashier->username,
            'role' => 'kasir',
            'is_active' => true,
            'default_opening_cash' => 350000,
        ])->assertRedirect();

        $cashier->refresh();
        $this->assertEquals(350000.00, (float) $cashier->default_opening_cash);

        // Cashier opens a shift — backend enforces Admin's configured modal even if another amount is sent
        $this->actingAs($cashier)->post('/pos/shift/open', [
            'shift_name' => 'Shift Pagi',
            'opening_cash' => 100000,
        ])->assertRedirect();

        $shift = CashierShift::where('cashier_id', $cashier->id)->latest('id')->first();
        $this->assertNotNull($shift);
        $this->assertEquals(350000.00, (float) $shift->opening_cash);
    }

    public function test_admin_can_update_shift_opening_cash_without_altering_cash_sales(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $cashier = User::factory()->create([
            'role' => 'kasir',
            'is_active' => true,
        ]);

        $shift = CashierShift::create([
            'cashier_id' => $cashier->id,
            'shift_name' => 'Shift Pagi',
            'opened_at' => now(),
            'opening_cash' => 200000,
            'total_cash_sales' => 150000,
        ]);

        $response = $this->actingAs($admin)->patch("/admin/shifts/{$shift->id}", [
            'opening_cash' => 250000,
            'total_cash_sales' => 999999,
            'closing_cash_actual' => 400000,
            'notes' => 'Koreksi modal awal oleh admin',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $shift->refresh();
        $this->assertEquals(250000.00, (float) $shift->opening_cash);
        $this->assertEquals(150000.00, (float) $shift->total_cash_sales);
        $this->assertEquals(400000.00, (float) $shift->closing_cash_actual);
        $this->assertEquals('Koreksi modal awal oleh admin', $shift->notes);
    }

    public function test_non_admin_cannot_update_shift_modal(): void
    {
        $cashier = User::factory()->create([
            'role' => 'kasir',
            'is_active' => true,
        ]);

        $shift = CashierShift::create([
            'cashier_id' => $cashier->id,
            'shift_name' => 'Shift Siang',
            'opened_at' => now(),
            'opening_cash' => 100000,
            'total_cash_sales' => 50000,
        ]);

        $response = $this->actingAs($cashier)->patch("/admin/shifts/{$shift->id}", [
            'opening_cash' => 500000,
        ]);

        $response->assertRedirect();

        $shift->refresh();
        $this->assertEquals(100000.00, (float) $shift->opening_cash);
    }
}
