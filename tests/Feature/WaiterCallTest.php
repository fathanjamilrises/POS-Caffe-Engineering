<?php

namespace Tests\Feature;

use App\Models\DiningTable;
use App\Models\User;
use App\Models\WaiterCall;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WaiterCallTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_waiter_call_is_saved_and_can_be_acknowledged_by_cashier_or_kitchen(): void
    {
        $table = DiningTable::factory()->create([
            'table_number' => 'Meja 1',
        ]);

        $cashier = User::factory()->create([
            'role' => 'kasir',
            'is_active' => true,
        ]);

        $kitchen = User::factory()->create([
            'role' => 'dapur',
            'is_active' => true,
        ]);

        $this->post("/table/{$table->qr_code_token}/call-waiter", [
            'assistance_type' => 'cutlery',
        ])->assertRedirect();

        $call = WaiterCall::first();
        $this->assertNotNull($call);
        $this->assertEquals($table->id, $call->dining_table_id);
        $this->assertEquals('cutlery', $call->assistance_type);
        $this->assertEquals('Minta Alat Makan / Sendok', $call->reason);
        $this->assertEquals('pending', $call->status);

        // Cashier acknowledges waiter call
        $this->actingAs($cashier)
            ->post("/pos/waiter-calls/{$call->id}/acknowledge")
            ->assertRedirect();

        $call->refresh();
        $this->assertEquals('acknowledged', $call->status);
        $this->assertEquals($cashier->id, $call->acknowledged_by);

        // Another call acknowledged by kitchen
        $this->post("/table/{$table->qr_code_token}/call-waiter", [
            'assistance_type' => 'cleaning',
        ])->assertRedirect();

        $secondCall = WaiterCall::latest('id')->first();
        $this->assertEquals('pending', $secondCall->status);

        $this->actingAs($kitchen)
            ->post("/kitchen/waiter-calls/{$secondCall->id}/acknowledge")
            ->assertRedirect();

        $secondCall->refresh();
        $this->assertEquals('acknowledged', $secondCall->status);
        $this->assertEquals($kitchen->id, $secondCall->acknowledged_by);
    }
}
