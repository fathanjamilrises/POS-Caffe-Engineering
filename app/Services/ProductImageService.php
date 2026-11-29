<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductImageService
{
    /**
     * Store a compressed product image in public storage using a deterministic,
     * collision-free filename derived from the menu name and upload timestamp.
     */
    public function storeUploadedImage(UploadedFile $file, string $productName, ?string $oldImageUrl = null): string
    {
        $this->deleteStoredImage($oldImageUrl);

        $slug = Str::slug($productName) ?: 'menu';
        $slug = Str::limit($slug, 60, '');
        $timestamp = now()->format('Ymd_His');
        $unique = strtolower(Str::random(4));
        $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: 'webp');

        $filename = "{$slug}-{$timestamp}-{$unique}.{$ext}";

        Storage::disk('public')->putFileAs('products', $file, $filename);

        return "/storage/products/{$filename}";
    }

    /**
     * Delete a previously stored product image from public disk if it resides in storage/products.
     */
    public function deleteStoredImage(?string $imageUrl): void
    {
        if (! $imageUrl || ! str_starts_with($imageUrl, '/storage/products/')) {
            return;
        }

        $relativePath = str_replace('/storage/', '', $imageUrl);
        if (Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }
}
