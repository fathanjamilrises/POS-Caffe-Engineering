/**
 * Client-side image compression utility for menu photos.
 * Resizes oversized photos and compresses them into lightweight WebP/JPEG
 * so server uploads stay fast and strictly within the 2 MB limit.
 */
export async function compressProductImage(file, options = {}) {
    const maxBytes = options.maxBytes ?? 2 * 1024 * 1024; // 2 MB
    const maxDimension = options.maxDimension ?? 1000;

    if (!file || !file.type.startsWith('image/')) {
        throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
    }

    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
        reader.readAsDataURL(file);
    });

    const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Format gambar tidak valid atau rusak.'));
        image.src = dataUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);

    const targetMime = 'image/webp';
    const fallbackMime = 'image/jpeg';

    const toBlob = (mime, quality) =>
        new Promise((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));

    let blob = await toBlob(targetMime, 0.82);
    let usedExt = 'webp';

    if (!blob || blob.type !== targetMime) {
        blob = await toBlob(fallbackMime, 0.82);
        usedExt = 'jpg';
    }

    if (blob && blob.size > maxBytes) {
        blob = await toBlob(usedExt === 'webp' ? targetMime : fallbackMime, 0.65);
    }

    if (!blob) {
        throw new Error('Gagal mengompres gambar.');
    }

    if (blob.size > maxBytes) {
        throw new Error('Ukuran gambar melebihi batas maksimal 2 MB meskipun sudah dikompres.');
    }

    const baseName = (file.name || 'menu').replace(/\.[^.]+$/, '');
    const compressedFile = new File([blob], `${baseName}.${usedExt}`, {
        type: blob.type,
        lastModified: Date.now(),
    });

    return {
        file: compressedFile,
        previewUrl: URL.createObjectURL(compressedFile),
        originalSize: file.size,
        compressedSize: compressedFile.size,
    };
}
