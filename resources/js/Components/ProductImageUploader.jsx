import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { compressProductImage } from '@/Utils/imageCompression';

function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ProductImageUploader({
    label = 'Foto Menu (Opsional, Maks. 2 MB)',
    currentImageUrl = '',
    selectedFile = null,
    onFileSelect,
    onRemove,
    error = null,
}) {
    const inputRef = useRef(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [compressing, setCompressing] = useState(false);
    const [sizeInfo, setSizeInfo] = useState(null);
    const [localError, setLocalError] = useState(null);

    const displayUrl = previewUrl || currentImageUrl || null;

    const handleFileChange = async (e) => {
        const rawFile = e.target.files?.[0];
        if (!rawFile) return;

        setLocalError(null);
        setCompressing(true);

        try {
            const result = await compressProductImage(rawFile, {
                maxBytes: 2 * 1024 * 1024,
                maxDimension: 1000,
            });
            setPreviewUrl(result.previewUrl);
            setSizeInfo({
                original: result.originalSize,
                compressed: result.compressedSize,
            });
            onFileSelect(result.file);
        } catch (err) {
            setLocalError(err.message || 'Gagal memproses gambar.');
            if (inputRef.current) inputRef.current.value = '';
        } finally {
            setCompressing(false);
        }
    };

    const handleClear = () => {
        setPreviewUrl(null);
        setSizeInfo(null);
        setLocalError(null);
        if (inputRef.current) inputRef.current.value = '';
        onRemove?.();
    };

    return (
        <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {label}
            </label>

            <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                onChange={handleFileChange}
                className="hidden"
            />

            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#08090D] border border-slate-200 dark:border-white/[0.08]">
                {/* Thumbnail Preview */}
                <div
                    onClick={() => !compressing && inputRef.current?.click()}
                    className="w-16 h-16 rounded-xl overflow-hidden bg-slate-200/70 dark:bg-white/[0.04] border border-slate-300 dark:border-white/[0.1] flex items-center justify-center shrink-0 cursor-pointer hover:border-indigo-500 transition-colors"
                >
                    {compressing ? (
                        <Loader2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 animate-spin" />
                    ) : displayUrl ? (
                        <img
                            src={displayUrl}
                            alt="Preview Menu"
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <ImagePlus className="w-6 h-6 text-slate-400 dark:text-slate-500" />
                    )}
                </div>

                {/* Upload Actions & Status */}
                <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            disabled={compressing}
                            onClick={() => inputRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {compressing
                                ? 'Mengompres...'
                                : displayUrl
                                ? 'Ganti Foto'
                                : 'Pilih Gambar'}
                        </button>

                        {displayUrl && !compressing && (
                            <button
                                type="button"
                                onClick={handleClear}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/25 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                            </button>
                        )}
                    </div>

                    {sizeInfo ? (
                        <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>
                                Auto-kompres: {formatBytes(sizeInfo.original)} &rarr; {formatBytes(sizeInfo.compressed)}
                            </span>
                        </div>
                    ) : (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                            JPG, PNG, WebP (Maks. 2 MB, otomatis dikompres &amp; disimpan ke storage).
                        </p>
                    )}
                </div>
            </div>

            {(localError || error) && (
                <div className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{localError || error}</span>
                </div>
            )}
        </div>
    );
}
