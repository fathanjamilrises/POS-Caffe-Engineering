<?php

namespace Tests\Feature;

use App\Models\DiningTable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StaticQrGatewayTest extends TestCase
{
    use RefreshDatabase;

    public function test_static_qr_gateway_redirects_to_active_dynamic_table_token_and_survives_token_rotation(): void
    {
        $table = DiningTable::factory()->create([
            'table_number' => 'Meja 1',
        ]);

        $initialToken = $table->qr_code_token;

        // 1. Scanning permanent QR redirects to initial dynamic token
        $this->get(route('table.scan', ['staticCode' => $table->static_qr_code]))
            ->assertRedirect(route('table.menu', ['token' => $initialToken]));

        // 2. Simulate token rotation after order is served
        $table->update(['qr_code_token' => 'NEW_ROTATED_TOKEN_123456789012']);

        // 3. Old token URL is now expired (404)
        $this->get(route('table.menu', ['token' => $initialToken]))
            ->assertNotFound();

        // 4. Permanent QR gateway still works and redirects to the new rotated token
        $this->get(route('table.scan', ['staticCode' => $table->static_qr_code]))
            ->assertRedirect(route('table.menu', ['token' => 'NEW_ROTATED_TOKEN_123456789012']));
    }
}
