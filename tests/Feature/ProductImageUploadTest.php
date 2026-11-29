<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductImageUploadTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_upload_product_image_with_custom_menu_name_and_date_format(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::factory()->create();

        $file = UploadedFile::fake()->image('raw-photo.jpg', 800, 800)->size(500);

        $this->actingAs($admin)
            ->post('/admin/products', [
                'category_id' => $category->id,
                'product_name' => 'Kopi Tubruk Robusta',
                'cost_price' => 10000,
                'selling_price' => 18000,
                'stock_qty' => 15,
                'requires_kitchen' => false,
                'is_available' => true,
                'image' => $file,
            ])
            ->assertRedirect();

        $product = Product::where('product_name', 'Kopi Tubruk Robusta')->firstOrFail();

        $this->assertNotNull($product->image_url);
        $this->assertStringStartsWith('/storage/products/kopi-tubruk-robusta-', $product->image_url);

        $relativePath = str_replace('/storage/', '', $product->image_url);
        Storage::disk('public')->assertExists($relativePath);
    }

    public function test_admin_rejects_product_image_larger_than_2mb(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::factory()->create();

        $oversizedFile = UploadedFile::fake()->image('huge.jpg')->size(2500);

        $this->actingAs($admin)
            ->post('/admin/products', [
                'category_id' => $category->id,
                'product_name' => 'Menu Berat',
                'cost_price' => 10000,
                'selling_price' => 18000,
                'stock_qty' => 10,
                'requires_kitchen' => false,
                'is_available' => true,
                'image' => $oversizedFile,
            ])
            ->assertSessionHasErrors('image');
    }
}
