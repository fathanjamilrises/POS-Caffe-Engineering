import React, { useState, useMemo } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Plus,
    RefreshCw,
    Search,
    QrCode,
    Receipt,
    Calendar,
    Tag,
    ExternalLink,
    Package,
    Clock,
    LayoutGrid,
    TrendingUp,
    TrendingDown,
    Wallet,
    AlertTriangle,
    DollarSign,
    Pencil,
    Trash2,
    FileSpreadsheet,
} from 'lucide-react';

import AdminAcrylicLayout from '@/Layouts/AdminAcrylicLayout';
import AcrylicModal from '@/Components/Acrylic/AcrylicModal';
import AcrylicInput from '@/Components/Acrylic/AcrylicInput';
import SpecularButton from '@/Components/Acrylic/SpecularButton';
import ProductImageUploader from '@/Components/ProductImageUploader';
import { useBarcodeScanner } from '@/Hooks/useBarcodeScanner';
import { toast } from '@/Services/toast';

function formatRupiah(amount) {
    const num = Number(amount) || 0;
    return `Rp ${num.toLocaleString('id-ID')}`;
}

export default function AdminDashboard({
    summary_metrics,
    products,
    cashier_shifts = [],
    recent_orders = [],
    categories = [],
    dining_tables = [],
    operational_expenses = [],
    filters = {},
}) {
    const [activeTab, setActiveTab] = useState('inventory');
    const [currentPreset, setCurrentPreset] = useState(filters.preset || 'today');
    const [customDate, setCustomDate] = useState(filters.date || '');
    const [searchQuery, setSearchQuery] = useState(filters.search || '');
    const [selectedCategory, setSelectedCategory] = useState(filters.category_id || 'all');
    const [selectedKitchenType, setSelectedKitchenType] = useState(filters.requires_kitchen || 'all');
    const [selectedStockStatus, setSelectedStockStatus] = useState(filters.stock_status || 'all');

    const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isCreateCategoryModalOpen, setIsCreateCategoryModalOpen] = useState(false);
    const [isEditCategoryModalOpen, setIsEditCategoryModalOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [editingShift, setEditingShift] = useState(null);

    const {
        data: shiftData,
        setData: setShiftData,
        patch: patchShift,
        processing: shiftProcessing,
        errors: shiftErrors,
        reset: resetShift,
    } = useForm({
        opening_cash: 0,
        closing_cash_actual: '',
        notes: '',
    });

    const openEditShiftModal = (shift) => {
        setEditingShift(shift);
        setShiftData({
            opening_cash: Number(shift.opening_cash) || 0,
            closing_cash_actual: shift.closing_cash_actual !== null && shift.closing_cash_actual !== undefined
                ? Number(shift.closing_cash_actual)
                : '',
            notes: shift.notes || '',
        });
    };

    const handleUpdateShift = (e) => {
        if (e) e.preventDefault();
        if (!editingShift) return;

        patchShift(`/admin/shifts/${editingShift.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingShift(null);
                resetShift();
            },
        });
    };

    const {
        data: adjustmentData,
        setData: setAdjustmentData,
        post: postAdjustment,
        processing: adjustmentProcessing,
        reset: resetAdjustment,
        errors: adjustmentErrors,
    } = useForm({
        product_id: '',
        movement_type: 'in',
        quantity_change: 1,
        notes: '',
    });

    const {
        data: editData,
        setData: setEditData,
        post: postEditProduct,
        processing: editProcessing,
        errors: editErrors,
    } = useForm({
        _method: 'put',
        category_id: '',
        barcode: '',
        image: null,
        image_url: '',
        remove_image: false,
        product_name: '',
        cost_price: 0,
        selling_price: 0,
        stock_qty: 0,
        requires_kitchen: false,
        is_available: true,
    });

    const {
        data: createData,
        setData: setCreateData,
        post: postProduct,
        processing: createProcessing,
        reset: resetCreate,
        errors: createErrors,
    } = useForm({
        category_id: categories?.[0]?.id || '',
        barcode: '',
        image: null,
        image_url: '',
        product_name: '',
        cost_price: '',
        selling_price: '',
        stock_qty: 0,
        requires_kitchen: true,
        is_available: true,
    });

    const {
        data: categoryData,
        setData: setCategoryData,
        post: postCategory,
        processing: categoryProcessing,
        reset: resetCategory,
        errors: categoryErrors,
    } = useForm({
        category_name: '',
    });

    const {
        data: expenseData,
        setData: setExpenseData,
        post: postExpense,
        processing: expenseProcessing,
        reset: resetExpense,
        errors: expenseErrors,
    } = useForm({
        title: '',
        category: 'operasional',
        amount: '',
        expense_date: new Date().toISOString().slice(0, 10),
        notes: '',
    });

    const handleSubmitExpense = (e) => {
        e.preventDefault();
        postExpense('/admin/expenses', {
            preserveScroll: true,
            onSuccess: () => {
                setIsExpenseModalOpen(false);
                resetExpense();
                toast.success('Beban operasional berhasil dicatat.');
            },
        });
    };

    const handleDeleteExpense = (expenseId) => {
        if (confirm('Yakin ingin menghapus catatan beban operasional ini?')) {
            router.delete(`/admin/expenses/${expenseId}`, {
                preserveScroll: true,
                onSuccess: () => toast.success('Catatan beban berhasil dihapus.'),
            });
        }
    };

    const {
        data: editCategoryData,
        setData: setEditCategoryData,
        put: putCategory,
        processing: editCategoryProcessing,
        errors: editCategoryErrors,
    } = useForm({
        category_name: '',
    });

    const handleOpenEditCategory = (cat) => {
        setEditingCategory(cat);
        setEditCategoryData('category_name', cat.category_name);
        setIsEditCategoryModalOpen(true);
    };

    const handleUpdateCategory = (e) => {
        e.preventDefault();
        if (!editingCategory) return;
        putCategory(`/admin/categories/${editingCategory.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsEditCategoryModalOpen(false);
                setEditingCategory(null);
                toast.success('Kategori berhasil diperbarui.');
            },
        });
    };

    const handleDeleteCategory = (cat) => {
        if (cat.products_count > 0) {
            toast.warning(`Kategori "${cat.category_name}" tidak bisa dihapus karena masih digunakan ${cat.products_count} menu.`);
            return;
        }
        if (confirm(`Yakin ingin menghapus kategori "${cat.category_name}"?`)) {
            router.delete(`/admin/categories/${cat.id}`, {
                preserveScroll: true,
                onSuccess: () => toast.success('Kategori berhasil dihapus.'),
                onError: (errs) => toast.error(Object.values(errs)[0] || 'Gagal menghapus kategori.'),
            });
        }
    };

    const handleBarcodeDetected = (barcode) => {
        const matched = products.data?.find((p) => p.barcode === barcode);
        if (matched) {
            handleOpenAdjustment(matched);
        } else {
            setSearchQuery(barcode);
            triggerFilter({ search: barcode });
        }
    };

    const { scannerStatus, lastScannedBarcode } = useBarcodeScanner(handleBarcodeDetected);

    const triggerFilter = (newFilters = {}) => {
        const queryParams = {
            search: searchQuery,
            category_id: selectedCategory,
            requires_kitchen: selectedKitchenType,
            stock_status: selectedStockStatus,
            preset: currentPreset,
            date: customDate,
            ...newFilters,
        };
        router.get('/admin', queryParams, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleDatePresetChange = (preset) => {
        setCurrentPreset(preset);
        setCustomDate('');
        triggerFilter({ preset, date: '' });
    };

    const handleCustomDateChange = (e) => {
        const val = e.target.value;
        setCustomDate(val);
        setCurrentPreset('custom');
        triggerFilter({ date: val, preset: 'custom' });
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        triggerFilter();
    };

    const handleQuickStockFilter = (status) => {
        setSelectedStockStatus(status);
        triggerFilter({ stock_status: status });
        setActiveTab('inventory');
    };

    const handleOpenAdjustment = (product) => {
        setSelectedProduct(product);
        setAdjustmentData({
            product_id: product.id,
            movement_type: 'in',
            quantity_change: 10,
            notes: 'Penambahan stok reguler',
        });
        setIsAdjustmentModalOpen(true);
    };

    const handleSubmitAdjustment = (e) => {
        e.preventDefault();
        postAdjustment('/admin/stock-adjustments', {
            preserveScroll: true,
            onSuccess: () => {
                setIsAdjustmentModalOpen(false);
                resetAdjustment();
            },
        });
    };

    const handleOpenEdit = (product) => {
        setSelectedProduct(product);
        setEditData({
            _method: 'put',
            category_id: product.category_id,
            barcode: product.barcode || '',
            image: null,
            image_url: product.image_url || '',
            remove_image: false,
            product_name: product.product_name,
            cost_price: product.cost_price,
            selling_price: product.selling_price,
            stock_qty: product.stock_qty,
            requires_kitchen: Boolean(product.requires_kitchen),
            is_available: Boolean(product.is_available),
        });
        setIsEditModalOpen(true);
    };

    const handleSubmitEdit = (e) => {
        e.preventDefault();
        if (!selectedProduct) return;
        postEditProduct(`/admin/products/${selectedProduct.id}`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setIsEditModalOpen(false),
        });
    };

    const handleOpenDelete = (product) => {
        setSelectedProduct(product);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!selectedProduct) return;
        router.delete(`/admin/products/${selectedProduct.id}`, {
            preserveScroll: true,
            onSuccess: () => setIsDeleteModalOpen(false),
        });
    };

    const handleOpenCreate = () => {
        resetCreate();
        if (categories?.length > 0) {
            setCreateData('category_id', categories[0].id);
        }
        setIsCreateModalOpen(true);
    };

    const handleSubmitCreate = (e) => {
        e.preventDefault();
        postProduct('/admin/products', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setIsCreateModalOpen(false);
                resetCreate();
            },
        });
    };

    const handleSubmitCategory = (e) => {
        e.preventDefault();
        postCategory('/admin/categories', {
            preserveScroll: true,
            onSuccess: () => {
                setIsCreateCategoryModalOpen(false);
                resetCategory();
            },
        });
    };

    const handleTableStatusChange = (tableId, nextStatus) => {
        router.patch(`/admin/tables/${tableId}/status`, { status: nextStatus }, { preserveScroll: true });
    };

    const previewCalculatedStock = useMemo(() => {
        if (!selectedProduct) return 0;
        const current = Number(selectedProduct.stock_qty) || 0;
        const change = Number(adjustmentData.quantity_change) || 0;
        if (adjustmentData.movement_type === 'in') return current + change;
        if (adjustmentData.movement_type === 'out') return Math.max(0, current - change);
        return Math.max(0, current + change);
    }, [selectedProduct, adjustmentData.movement_type, adjustmentData.quantity_change]);

    /* ===================================================================
       Tab definitions — single source of truth
    =================================================================== */
    const tabs = [
        { id: 'inventory', label: 'Menu & Stok', icon: Package, count: products.total || products.data?.length || 0 },
        { id: 'shifts', label: 'Rekap Shift', icon: Clock, count: cashier_shifts.length },
        { id: 'orders', label: 'Riwayat Transaksi', icon: Receipt, count: recent_orders.length },
        { id: 'tables', label: 'Status Meja', icon: LayoutGrid, count: dining_tables.length },
        { id: 'expenses', label: 'Beban Operasional', icon: DollarSign, count: operational_expenses.length },
    ];

    return (
        <AdminAcrylicLayout
            title="Beranda"
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onQuickSearch={(q) => triggerFilter({ search: q })}
        >
            <Head title="Beranda — Dashboard" />

            {/* ============================================================
                1. HEADER & FILTER PERIODE
            ============================================================ */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs dark:shadow-sm">
                <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#4338CA] via-[#3730A3] to-[#1E1B4B] flex items-center justify-center border border-indigo-400/30 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] shrink-0">
                        <Calendar className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                            Ringkasan Penjualan & Operasional
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-slate-400 font-medium truncate mt-0.5">
                            Periode Laporan: <span className="text-indigo-600 dark:text-indigo-300 font-semibold">{summary_metrics.label}</span>
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {[
                        { id: 'today', label: 'Hari Ini' },
                        { id: 'yesterday', label: 'Kemarin' },
                        { id: 'this_week', label: 'Minggu Ini' },
                        { id: 'this_month', label: 'Bulan Ini' },
                    ].map((btn) => (
                        <button
                            key={btn.id}
                            type="button"
                            onClick={() => handleDatePresetChange(btn.id)}
                            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 ${
                                currentPreset === btn.id
                                    ? 'bg-gradient-to-r from-[#4338CA] to-[#3730A3] text-white shadow-xs dark:bg-gradient-to-r dark:from-indigo-950/80 dark:to-indigo-900/50 dark:border dark:border-indigo-500/40'
                                    : 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 dark:text-slate-300 dark:hover:text-white dark:bg-white/[0.02] dark:hover:bg-white/[0.06] dark:border-white/[0.06]'
                            }`}
                        >
                            {btn.label}
                        </button>
                    ))}

                    <input
                        type="date"
                        value={customDate}
                        onChange={handleCustomDateChange}
                        className="min-h-[42px] bg-slate-50 dark:bg-[#08090D] text-sm text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 transition-colors"
                        title="Pilih tanggal khusus"
                    />

                    <button
                        type="button"
                        onClick={() => triggerFilter()}
                        className="w-[42px] h-[42px] text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl border border-slate-200 dark:border-white/[0.06] bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.02] dark:hover:bg-white/[0.06] flex items-center justify-center transition-colors shrink-0 active:scale-95"
                        title="Perbarui data"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* ============================================================
                2. RINGKASAN KEUANGAN & OPERASIONAL — METRIK TERARAH
            ============================================================ */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Pendapatan Kotor */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] transition-all shadow-xs dark:shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Total Pendapatan
                            </span>
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                <Wallet className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                            {formatRupiah(summary_metrics.gross_revenue)}
                        </div>
                    </div>
                    <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                        <span>Tunai: <strong className="text-slate-800 dark:text-slate-200">{formatRupiah(summary_metrics.cash_revenue)}</strong></span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span>QRIS: <strong className="text-indigo-600 dark:text-indigo-300">{formatRupiah(summary_metrics.qris_revenue)}</strong></span>
                    </div>
                </div>

                {/* 2. Modal & Beban (HPP) */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] transition-all shadow-xs dark:shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Modal & Beban
                            </span>
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                                <TrendingDown className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight">
                            {formatRupiah(summary_metrics.total_cost + summary_metrics.operational_expenses)}
                        </div>
                    </div>
                    <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                        <span>HPP: <strong className="text-slate-800 dark:text-slate-200">{formatRupiah(summary_metrics.total_cost)}</strong></span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span>Beban: <strong className="text-slate-800 dark:text-slate-200">{formatRupiah(summary_metrics.operational_expenses)}</strong></span>
                    </div>
                </div>

                {/* 3. Laba Bersih (Hero Metric Card) */}
                <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-br dark:from-[#0C0E16] dark:via-[#111322] dark:to-[#161830] border border-indigo-200 dark:border-indigo-500/35 hover:border-indigo-300 dark:hover:border-indigo-500/55 transition-all shadow-xs dark:shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                                Laba Bersih
                            </span>
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                <TrendingUp className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400 tracking-tight">
                            {formatRupiah(summary_metrics.net_profit)}
                        </div>
                    </div>
                    <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                        <span>Volume:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-bold">{summary_metrics.total_orders_count} pesanan</span>
                    </div>
                </div>

                {/* 4. Stok Kritis (Actionable Alert Card) */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14] transition-all shadow-xs dark:shadow-sm flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                                Stok Kritis
                            </span>
                            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-4 h-4" />
                            </div>
                        </div>
                        <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white tracking-tight flex items-baseline gap-2">
                            <span>{summary_metrics.critical_stock_count}</span>
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">varian perlu restok</span>
                        </div>
                    </div>
                    <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-xs">
                        <button
                            type="button"
                            onClick={() => handleQuickStockFilter('out_of_stock')}
                            className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors"
                        >
                            {summary_metrics.out_of_stock_count} Habis
                        </button>
                        <button
                            type="button"
                            onClick={() => handleQuickStockFilter('low_stock')}
                            className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 hover:bg-amber-100 dark:hover:bg-amber-500/25 transition-colors"
                        >
                            Menipis (≤5)
                        </button>
                        <Link href="/admin/products" className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs transition-colors font-medium">
                            Katalog →
                        </Link>
                    </div>
                </div>
            </section>

            {/* ============================================================
                3. TAB NAVIGASI DATA (KEYCAP STYLE)
            ============================================================ */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 select-none">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2.5 min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98] ${
                                isActive
                                    ? 'bg-gradient-to-r from-[#4338CA] to-[#3730A3] text-white shadow-xs dark:bg-gradient-to-r dark:from-indigo-950/80 dark:via-indigo-900/50 dark:to-indigo-950/30 dark:text-white dark:border dark:border-indigo-500/40 dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]'
                                    : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 dark:bg-[#0C0E16]/60 dark:hover:bg-[#141824] dark:text-slate-400 dark:hover:text-white dark:border-white/[0.04] dark:hover:border-white/[0.08] shadow-xs'
                            }`}
                        >
                            <Icon className={`w-4 h-4 ${isActive ? 'text-white dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} />
                            <span>{tab.label}</span>
                            <span
                                className={`text-xs font-mono px-2 py-0.5 rounded-md ${
                                    isActive
                                        ? 'bg-white/20 text-white dark:bg-indigo-500/20 dark:text-indigo-300 dark:border dark:border-indigo-500/30'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-white/[0.04] dark:text-slate-500 dark:border-white/[0.04]'
                                }`}
                            >
                                {tab.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* ============================================================
                TAB: MENU & STOK
            ============================================================ */}
            {activeTab === 'inventory' && (
                <div className="space-y-4">
                    {/* Filter Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 min-w-[200px]">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari barcode atau nama menu..."
                                    className="w-full bg-slate-50 dark:bg-[#08090D] border border-slate-200 dark:border-white/[0.08] rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <button type="submit" className="px-4 py-2.5 text-sm text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] rounded-lg transition-colors">
                                Cari
                            </button>
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={selectedCategory}
                                onChange={(e) => {
                                    setSelectedCategory(e.target.value);
                                    triggerFilter({ category_id: e.target.value });
                                }}
                                className="min-h-[44px] bg-slate-50 dark:bg-[#08090D] text-sm text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/[0.08] rounded-xl px-3.5 py-2 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">Semua Kategori</option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.category_name} ({c.products_count ?? 0})
                                    </option>
                                ))}
                            </select>

                            <select
                                value={selectedKitchenType}
                                onChange={(e) => {
                                    setSelectedKitchenType(e.target.value);
                                    triggerFilter({ requires_kitchen: e.target.value });
                                }}
                                className="min-h-[44px] bg-slate-50 dark:bg-[#08090D] text-sm text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/[0.08] rounded-xl px-3.5 py-2 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">Semua Tipe</option>
                                <option value="true">Perlu Dapur</option>
                                <option value="false">Instan</option>
                            </select>

                            <select
                                value={selectedStockStatus}
                                onChange={(e) => {
                                    setSelectedStockStatus(e.target.value);
                                    triggerFilter({ stock_status: e.target.value });
                                }}
                                className="min-h-[44px] bg-slate-50 dark:bg-[#08090D] text-sm text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/[0.08] rounded-xl px-3.5 py-2 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="all">Semua Stok</option>
                                <option value="available">Stok Aman (&gt; 5)</option>
                                <option value="low_stock">Menipis (1-5)</option>
                                <option value="out_of_stock">Habis (0)</option>
                            </select>

                            <Link href="/admin/products">
                                <button type="button" className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 hover:bg-slate-200 border border-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.08] rounded-xl transition-colors">
                                    <ExternalLink className="w-4 h-4" />
                                    <span className="hidden sm:inline">Katalog Lengkap</span>
                                </button>
                            </Link>

                            <button
                                type="button"
                                onClick={() => setIsCreateCategoryModalOpen(true)}
                                className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white bg-slate-100 hover:bg-slate-200 border border-slate-200 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.08] rounded-xl transition-colors"
                            >
                                <Tag className="w-4 h-4" />
                                <span className="hidden sm:inline">Kategori Baru</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleOpenCreate}
                                className="min-h-[44px] flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-b from-[#4F46E5] to-[#3730A3] border border-indigo-400/30 rounded-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)] hover:from-[#4338CA] hover:to-[#312E81] transition-all active:scale-95"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Tambah Menu</span>
                            </button>
                        </div>
                    </div>

                    {/* Tabel Produk (Anti Tumpang Tindih) */}
                    <div className="rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-xs dark:shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300 min-w-[950px]">
                                <thead className="bg-slate-50 dark:bg-[#0A0C14] text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.06]">
                                    <tr>
                                        <th className="py-3.5 px-4 font-semibold whitespace-nowrap w-[140px]">Barcode</th>
                                        <th className="py-3.5 px-4 font-semibold whitespace-nowrap min-w-[200px]">Nama Menu</th>
                                        <th className="py-3.5 px-4 font-semibold text-center whitespace-nowrap w-[90px]">Tipe</th>
                                        <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap w-[110px]">Modal</th>
                                        <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap w-[110px]">Harga Jual</th>
                                        <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap w-[90px]">Margin</th>
                                        <th className="py-3.5 px-4 font-semibold text-center whitespace-nowrap w-[90px]">Stok</th>
                                        <th className="py-3.5 px-4 font-semibold text-center whitespace-nowrap w-[110px]">Status</th>
                                        <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap w-[150px]">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                                    {products.data?.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="py-12 text-center text-slate-500">
                                                Tidak ada menu yang sesuai dengan filter.
                                            </td>
                                        </tr>
                                    ) : (
                                        products.data?.map((p) => {
                                            const cost = Number(p.cost_price) || 0;
                                            const selling = Number(p.selling_price) || 0;
                                            const margin = selling > 0 ? (((selling - cost) / selling) * 100).toFixed(1) : 0;
                                            const isOutOfStock = p.stock_qty <= 0;
                                            const isLowStock = p.stock_qty > 0 && p.stock_qty <= 5;

                                            return (
                                                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                                                    <td className="py-3.5 px-4 font-mono text-xs text-indigo-600 dark:text-indigo-300 whitespace-nowrap">
                                                        {p.barcode || '—'}
                                                    </td>
                                                    <td className="py-3.5 px-4 min-w-[200px]">
                                                        <div className="font-semibold text-slate-900 dark:text-white">{p.product_name}</div>
                                                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{p.category?.category_name || '—'}</div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center text-xs whitespace-nowrap">
                                                        {p.requires_kitchen ? (
                                                            <span className="font-medium text-amber-600 dark:text-amber-300">Dapur</span>
                                                        ) : (
                                                            <span className="text-slate-500 dark:text-slate-400">Instan</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">
                                                        {formatRupiah(p.cost_price)}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 dark:text-white text-xs whitespace-nowrap">
                                                        {formatRupiah(p.selling_price)}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 text-xs whitespace-nowrap">
                                                        {margin}%
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-mono tabular-nums whitespace-nowrap">
                                                        <span className={
                                                            isOutOfStock ? 'text-rose-600 dark:text-rose-400 font-bold'
                                                            : isLowStock ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                                            : 'text-slate-800 dark:text-slate-200'
                                                        }>
                                                            {p.stock_qty}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                                                            <span className={`w-1.5 h-1.5 rounded-full ${
                                                                isOutOfStock || !p.is_available ? 'bg-rose-500' : 'bg-emerald-400'
                                                             }`} />
                                                            {isOutOfStock || !p.is_available ? 'Habis' : 'Tersedia'}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenAdjustment(p)}
                                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.06] transition-all min-h-[34px] active:scale-95 shadow-xs"
                                                            >
                                                                Stok
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenEdit(p)}
                                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.06] transition-all min-h-[34px] active:scale-95 shadow-xs"
                                                            >
                                                                Edit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenDelete(p)}
                                                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/20 transition-all min-h-[34px] active:scale-95 shadow-xs"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        {products.links && products.links.length > 3 && (
                            <div className="px-4 py-3 border-t border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-transparent flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                                <span>
                                    {products.from || 0} – {products.to || 0} dari {products.total || 0} menu
                                </span>
                                <div className="flex items-center gap-1">
                                    {products.links.map((link, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={!link.url}
                                            onClick={() => {
                                                if (link.url) router.get(link.url, {}, { preserveScroll: true });
                                            }}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                            className={`px-2.5 py-1 rounded text-xs transition-colors ${
                                                link.active
                                                    ? 'bg-indigo-600 text-white font-semibold'
                                                    : link.url
                                                    ? 'hover:bg-white/[0.06] text-slate-300'
                                                    : 'text-slate-600 cursor-not-allowed'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ============================================================
                TAB: REKAP SHIFT
            ============================================================ */}
            {activeTab === 'shifts' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Rekap Kasir & Shift Kerja</h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Riwayat pembukuan kas, modal awal, penjualan tunai/QRIS, dan selisih fisik.</p>
                        </div>
                        <a href="/admin/export/excel?type=shifts">
                            <button
                                type="button"
                                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] rounded-xl transition-all flex items-center gap-2 active:scale-95 shadow-xs"
                            >
                                <span>Unduh Laporan Excel</span>
                            </button>
                        </a>
                    </div>

                    <div className="rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-xs dark:shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300 min-w-[850px]">
                                <thead className="bg-slate-50 dark:bg-[#0A0C14] text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.06]">
                                    <tr>
                                        <th className="py-3.5 px-4 font-semibold">Nama Shift</th>
                                        <th className="py-3.5 px-4 font-semibold">Kasir Bertugas</th>
                                        <th className="py-3.5 px-4 font-semibold">Waktu Operasional</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Modal Awal</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Penjualan Tunai</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Penjualan QRIS</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Kas Fisik Akhir</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Selisih Kas</th>
                                        <th className="py-3.5 px-4 font-semibold text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                                    {cashier_shifts.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="py-12 text-center text-slate-500">
                                                Belum ada data shift kasir pada periode ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        cashier_shifts.map((s) => {
                                            const isClosed = Boolean(s.closed_at);
                                            const disc = s.discrepancy;

                                            return (
                                                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                                                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">{s.shift_name}</td>
                                                    <td className="py-3.5 px-4 text-slate-700 dark:text-slate-200">{s.cashier?.full_name || '—'}</td>
                                                    <td className="py-3.5 px-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                                                        <div className="text-slate-800 dark:text-slate-200">{new Date(s.opened_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
                                                        <div className="mt-0.5">
                                                            {isClosed
                                                                ? new Date(s.closed_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                                                : <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />Aktif</span>
                                                            }
                                                        </div>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-400">{formatRupiah(s.opening_cash)}</td>
                                                    <td className="py-3.5 px-4 text-right font-mono text-slate-800 dark:text-slate-200">{formatRupiah(s.total_cash_sales)}</td>
                                                    <td className="py-3.5 px-4 text-right font-mono text-indigo-600 dark:text-indigo-300">{formatRupiah(s.total_qris_sales)}</td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-900 dark:text-white">
                                                        {s.closing_cash_actual !== null ? formatRupiah(s.closing_cash_actual) : '—'}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right font-mono font-bold">
                                                        {disc !== null && disc !== undefined ? (
                                                            <span className={disc === 0 ? 'text-emerald-400' : disc > 0 ? 'text-indigo-400' : 'text-rose-400'}>
                                                                {disc > 0 ? `+${formatRupiah(disc)}` : formatRupiah(disc)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-500">—</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditShiftModal(s)}
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-[#4338CA] border border-indigo-200 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/30 transition-colors cursor-pointer"
                                                            title="Edit Modal Awal Shift"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                            <span>Edit Modal</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================
                TAB: RIWAYAT TRANSAKSI
            ============================================================ */}
            {activeTab === 'orders' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Riwayat Transaksi Pelanggan</h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Daftar transaksi terbaru: invoice, meja/sumber, kasir, metode pembayaran, dan status bayar.</p>
                        </div>
                        <a href="/admin/export/excel?type=orders">
                            <button
                                type="button"
                                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] rounded-xl transition-all flex items-center gap-2 active:scale-95 shadow-xs"
                            >
                                <span>Unduh Transaksi Excel</span>
                            </button>
                        </a>
                    </div>

                    <div className="rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-xs dark:shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300 min-w-[950px]">
                                <thead className="bg-slate-50 dark:bg-[#0A0C14] text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.06]">
                                    <tr>
                                        <th className="py-3.5 px-4 font-semibold">Invoice & Antrean</th>
                                        <th className="py-3.5 px-4 font-semibold">Sumber</th>
                                        <th className="py-3.5 px-4 font-semibold">Kasir</th>
                                        <th className="py-3.5 px-4 font-semibold">Metode</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Modal</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Total Tagihan</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Diterima / Kembali</th>
                                        <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                                        <th className="py-3.5 px-4 font-semibold text-right">Waktu</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                                    {recent_orders.length === 0 ? (
                                        <tr>
                                            <td colSpan="9" className="py-12 text-center text-slate-500">
                                                Belum ada transaksi pada periode ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        recent_orders.map((o) => (
                                            <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                                                <td className="py-3.5 px-4 font-mono text-xs">
                                                    <div className="font-semibold text-slate-900 dark:text-white">{o.invoice_number}</div>
                                                    <div className="text-indigo-600 dark:text-indigo-400 font-bold mt-0.5">#{o.token_number}</div>
                                                </td>
                                                <td className="py-3.5 px-4 text-xs">
                                                    {o.order_source === 'qr_table' ? (
                                                        <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 font-medium">
                                                            <QrCode className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                                            <span>{o.table?.table_number ? (o.table.table_number.toLowerCase().startsWith('meja') ? o.table.table_number : `Meja ${o.table.table_number}`) : 'QR Meja'}</span>
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-500 dark:text-slate-400 font-medium">Kasir Langsung</span>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-200">{o.cashier?.full_name || '—'}</td>
                                                <td className="py-3.5 px-4 text-xs">
                                                    <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                                                        o.payment_method === 'qris'
                                                            ? 'bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25'
                                                            : 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
                                                    }`}>
                                                        {o.payment_method?.toUpperCase()}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-mono text-slate-600 dark:text-slate-400 text-xs">
                                                    {formatRupiah(o.total_cost)}
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white text-xs">
                                                    {formatRupiah(o.total_amount)}
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-mono text-xs">
                                                    <div className="text-slate-700 dark:text-slate-200">{formatRupiah(o.amount_received)}</div>
                                                    <div className="text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">Kembali: {formatRupiah(o.change_amount)}</div>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                                        o.payment_status === 'paid' ? 'text-emerald-400' : 'text-rose-400'
                                                    }`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${
                                                            o.payment_status === 'paid' ? 'bg-emerald-400' : 'bg-rose-500'
                                                        }`} />
                                                        {o.payment_status === 'paid' ? 'Lunas' : 'Belum'}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-400">
                                                    {new Date(o.created_at).toLocaleTimeString('id-ID', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================
                TAB: STATUS MEJA
            ============================================================ */}
            {activeTab === 'tables' && (
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Status Meja Makan</h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Pantau meja terisi, kosong, atau reservasi beserta pesanan aktif pelanggan.</p>
                        </div>
                        <Link href="/tables">
                            <button
                                type="button"
                                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-200 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.03] dark:hover:bg-white/[0.08] border border-slate-200 dark:border-white/[0.08] rounded-xl transition-all flex items-center gap-2 active:scale-95 shadow-xs"
                            >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Buka Layar Meja & QR</span>
                            </button>
                        </Link>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                        {dining_tables.map((table) => {
                            const isAvailable = table.status === 'available';
                            return (
                                <div
                                    key={table.id}
                                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between h-40 shadow-xs dark:shadow-sm ${
                                        isAvailable
                                            ? 'bg-white dark:bg-[#0C0E16] border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.14]'
                                            : 'bg-amber-50/60 dark:bg-gradient-to-br dark:from-[#0C0E16] dark:to-[#1a1820] border-amber-300 dark:border-amber-500/30'
                                    }`}
                                >
                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-base font-bold text-slate-900 dark:text-white">{table.table_number}</span>
                                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${
                                                isAvailable ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                                            }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'}`} />
                                                <span>{isAvailable ? 'Kosong' : 'Terisi'}</span>
                                            </span>
                                        </div>
                                        <div className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                                            <QrCode className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                            <span className="font-mono text-slate-700 dark:text-slate-300">{table.qr_code_token ? table.qr_code_token.substring(0, 8) + '...' : '—'}</span>
                                        </div>
                                        {table.orders_count > 0 && (
                                            <div className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                                {table.orders_count} pesanan aktif
                                            </div>
                                        )}
                                    </div>
                                    <div className="pt-2 border-t border-slate-200 dark:border-white/[0.06]">
                                        <select
                                            value={table.status}
                                            onChange={(e) => handleTableStatusChange(table.id, e.target.value)}
                                            className="w-full bg-slate-50 dark:bg-[#08090D] text-xs font-medium text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-white/[0.08] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 min-h-[36px]"
                                        >
                                            <option value="available">Kosong</option>
                                            <option value="occupied">Terisi</option>
                                            <option value="reserved">Dipesan</option>
                                        </select>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ============================================================
                TAB 5: BEBAN OPERASIONAL (NET PROFIT & EXPENSE TRACKER)
            ============================================================ */}
            {activeTab === 'expenses' && (
                <div className="space-y-4">
                    {/* Top P&L Financial Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] flex flex-col justify-between shadow-xs">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Omzet Kotor</span>
                            <div className="mt-2 text-xl font-bold font-mono text-slate-900 dark:text-white">
                                {formatRupiah(summary_metrics.total_revenue)}
                            </div>
                            <span className="text-[11px] text-slate-500 mt-1">Total penjualan kotor</span>
                        </div>
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] flex flex-col justify-between shadow-xs">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Laba Kotor (Gross Profit)</span>
                            <div className="mt-2 text-xl font-bold font-mono text-indigo-600 dark:text-indigo-300">
                                {formatRupiah(summary_metrics.gross_profit)}
                            </div>
                            <span className="text-[11px] text-slate-500 mt-1">Omzet dikurangi HPP Produk</span>
                        </div>
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] flex flex-col justify-between shadow-xs">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Total Beban Operasional</span>
                            <div className="mt-2 text-xl font-bold font-mono text-rose-600 dark:text-rose-300">
                                {formatRupiah(summary_metrics.total_operational_expenses || 0)}
                            </div>
                            <span className="text-[11px] text-slate-500 mt-1">Biaya utilitas, sewa, operasional</span>
                        </div>
                        <div className="p-4 rounded-xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] flex flex-col justify-between shadow-xs">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Laba Bersih (Net Profit)</span>
                            <div className="mt-2 text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                                {formatRupiah((summary_metrics.gross_profit || 0) - (summary_metrics.total_operational_expenses || 0))}
                            </div>
                            <span className="text-[11px] text-slate-500 mt-1">Laba kotor setelah seluruh beban</span>
                        </div>
                    </div>

                    {/* Table Container */}
                    <div className="p-4 rounded-2xl bg-white dark:bg-[#0C0E16] border border-slate-200 dark:border-white/[0.08] shadow-xs dark:shadow-sm space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                                    Daftar Beban & Pengeluaran Operasional
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                    Catatan pengeluaran riil untuk kalkulasi Laba Bersih akurat
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <a
                                    href="/admin/export/excel?type=expenses"
                                    className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 hover:text-slate-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.08] dark:text-slate-300 dark:hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                                >
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                                    <span>Ekspor CSV</span>
                                </a>
                                <SpecularButton
                                    variant="primary"
                                    size="sm"
                                    icon={Plus}
                                    onClick={() => setIsExpenseModalOpen(true)}
                                >
                                    Catat Beban Baru
                                </SpecularButton>
                            </div>
                        </div>

                        {operational_expenses.length === 0 ? (
                            <div className="py-12 text-center text-slate-500 text-xs space-y-2">
                                <DollarSign className="w-8 h-8 mx-auto text-slate-600 opacity-40" />
                                <p>Belum ada catatan beban operasional pada periode ini.</p>
                                <button
                                    type="button"
                                    onClick={() => setIsExpenseModalOpen(true)}
                                    className="text-indigo-400 hover:text-indigo-300 font-bold"
                                >
                                    + Catat Beban Pertama
                                </button>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-[#08090D] text-slate-600 dark:text-slate-400 uppercase font-mono text-[10px] tracking-wider border-b border-slate-200 dark:border-white/[0.06]">
                                        <tr>
                                            <th className="py-3 px-3">Tanggal</th>
                                            <th className="py-3 px-3">Keperluan / Judul</th>
                                            <th className="py-3 px-3">Kategori</th>
                                            <th className="py-3 px-3 text-right">Nominal</th>
                                            <th className="py-3 px-3">Dicatat Oleh</th>
                                            <th className="py-3 px-3">Catatan</th>
                                            <th className="py-3 px-3 text-center">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
                                        {operational_expenses.map((exp) => (
                                            <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors">
                                                <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                    {exp.expense_date}
                                                </td>
                                                <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                                                    {exp.expense_name || exp.title}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-slate-100 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300">
                                                        {exp.category}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-3 font-mono font-bold text-rose-600 dark:text-rose-300 text-right whitespace-nowrap">
                                                    {formatRupiah(exp.amount)}
                                                </td>
                                                <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                                    {exp.user?.name || 'Sistem'}
                                                </td>
                                                <td className="py-3 px-3 text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                                                    {exp.notes || '-'}
                                                </td>
                                                <td className="py-3 px-3 text-center whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteExpense(exp.id)}
                                                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                                        title="Hapus beban ini"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ============================================================
                MODAL 1: PENYESUAIAN STOK
            ============================================================ */}
            <AcrylicModal
                isOpen={isAdjustmentModalOpen}
                onClose={() => setIsAdjustmentModalOpen(false)}
                title="Ubah Stok Menu"
                subtitle={selectedProduct ? `${selectedProduct.product_name} (${selectedProduct.barcode || 'Tanpa barcode'})` : ''}
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsAdjustmentModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={adjustmentProcessing}
                            onClick={handleSubmitAdjustment}
                        >
                            Simpan Perubahan
                        </SpecularButton>
                    </>
                }
            >
                {selectedProduct && (
                    <form onSubmit={handleSubmitAdjustment} className="space-y-5">
                        {/* Ringkasan Perhitungan Stok */}
                        <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
                            <div>
                                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Stok Saat Ini</span>
                                <span className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                                    {selectedProduct.stock_qty} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">unit</span>
                                </span>
                            </div>
                            <div className="text-right">
                                <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Perkiraan Stok Baru</span>
                                <span className="text-2xl font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                    {previewCalculatedStock} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">unit</span>
                                </span>
                            </div>
                        </div>

                        {/* Pilihan Tipe Mutasi */}
                        <div>
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 block mb-2">
                                Tipe Perubahan Stok
                            </label>
                            <div className="grid grid-cols-3 gap-2.5">
                                {[
                                    { id: 'in', label: 'Masuk (+)', desc: 'Tambah stok' },
                                    { id: 'out', label: 'Keluar (−)', desc: 'Kurangi stok' },
                                    { id: 'adjustment', label: 'Koreksi (~)', desc: 'Hitung fisik' },
                                ].map((type) => (
                                    <button
                                        key={type.id}
                                        type="button"
                                        onClick={() => setAdjustmentData('movement_type', type.id)}
                                        className={`py-3 px-2 rounded-xl border transition-all text-center min-h-[52px] flex flex-col items-center justify-center ${
                                            adjustmentData.movement_type === type.id
                                                ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-400 dark:border-indigo-500/50 text-indigo-700 dark:text-white font-semibold shadow-xs'
                                                : 'bg-slate-100 dark:bg-white/[0.02] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.04]'
                                        }`}
                                    >
                                        <span className="text-sm">{type.label}</span>
                                        <span className="text-[11px] opacity-70">{type.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Jumlah Input */}
                        <AcrylicInput
                            label="Jumlah Unit Perubahan"
                            type="number"
                            min="1"
                            value={adjustmentData.quantity_change}
                            onChange={(e) => setAdjustmentData('quantity_change', parseInt(e.target.value) || 0)}
                            error={adjustmentErrors.quantity_change}
                            required
                        />

                        {/* Catatan */}
                        <div>
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 block mb-1.5">
                                Catatan / Keterangan (Opsional)
                            </label>
                            <textarea
                                rows="2"
                                value={adjustmentData.notes}
                                onChange={(e) => setAdjustmentData('notes', e.target.value)}
                                placeholder="Contoh: Penerimaan barang dari supplier, barang rusak, atau opname fisik"
                                className="w-full bg-white dark:bg-[#08090D] border border-slate-300 dark:border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 shadow-xs"
                            />
                        </div>
                    </form>
                )}
            </AcrylicModal>

            {/* ============================================================
                MODAL 2: EDIT PRODUK & HARGA
            ============================================================ */}
            <AcrylicModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                title="Edit Produk & Harga"
                subtitle="Perbarui data menu, harga modal, harga jual, dan status penjualan."
                maxWidth="max-w-xl"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsEditModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={editProcessing}
                            onClick={handleSubmitEdit}
                        >
                            Simpan Perubahan
                        </SpecularButton>
                    </>
                }
            >
                <form onSubmit={handleSubmitEdit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <AcrylicInput
                            label="Nama Menu"
                            value={editData.product_name}
                            onChange={(e) => setEditData('product_name', e.target.value)}
                            error={editErrors.product_name}
                            required
                        />
                        <AcrylicInput
                            label="Barcode (Opsional)"
                            value={editData.barcode}
                            onChange={(e) => setEditData('barcode', e.target.value)}
                            inputClassName="font-mono text-indigo-700 dark:text-indigo-300"
                            placeholder="Contoh: 8991001"
                        />
                    </div>

                    <ProductImageUploader
                        key={`dash-edit-img-${selectedProduct?.id || 'none'}`}
                        label="Foto Menu (Opsional)"
                        currentImageUrl={editData.remove_image ? '' : editData.image_url}
                        selectedFile={editData.image}
                        onFileSelect={(file) => {
                            setEditData((prev) => ({
                                ...prev,
                                image: file,
                                remove_image: false,
                            }));
                        }}
                        onRemove={() => {
                            setEditData((prev) => ({
                                ...prev,
                                image: null,
                                image_url: '',
                                remove_image: true,
                            }));
                        }}
                        error={editErrors.image || editErrors.image_url}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 block mb-1.5">
                                Kategori
                            </label>
                            <select
                                value={editData.category_id}
                                onChange={(e) => setEditData('category_id', e.target.value)}
                                className="w-full bg-white dark:bg-[#08090D] border border-slate-300 dark:border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 min-h-[44px] shadow-xs"
                            >
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.category_name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <AcrylicInput
                            label="Stok Tersedia (Unit)"
                            type="number"
                            min="0"
                            value={editData.stock_qty}
                            onChange={(e) => setEditData('stock_qty', parseInt(e.target.value) || 0)}
                            inputClassName="font-mono"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <AcrylicInput
                            label="Harga Modal HPP (Rp)"
                            type="number"
                            min="0"
                            value={editData.cost_price}
                            onChange={(e) => setEditData('cost_price', parseFloat(e.target.value) || 0)}
                            inputClassName="font-mono"
                            required
                        />
                        <AcrylicInput
                            label="Harga Jual (Rp)"
                            type="number"
                            min="0"
                            value={editData.selling_price}
                            onChange={(e) => setEditData('selling_price', parseFloat(e.target.value) || 0)}
                            inputClassName="font-mono"
                            required
                        />
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06] space-y-3.5">
                        <label className="flex items-start gap-3.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={editData.requires_kitchen}
                                onChange={(e) => setEditData('requires_kitchen', e.target.checked)}
                                className="rounded bg-white dark:bg-[#08090D] border-slate-300 dark:border-white/20 text-indigo-600 focus:ring-indigo-500 w-5 h-5 mt-0.5 shrink-0"
                            />
                            <div>
                                <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                                    Perlu dimasak di dapur (Kitchen KDS)
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 leading-normal block mt-0.5">
                                    Centang jika pesanan harus diproses oleh staf dapur (makanan masak).
                                </span>
                            </div>
                        </label>

                        <div className="h-px bg-slate-200 dark:bg-white/[0.06]" />

                        <label className="flex items-start gap-3.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={editData.is_available}
                                onChange={(e) => setEditData('is_available', e.target.checked)}
                                className="rounded bg-white dark:bg-[#08090D] border-slate-300 dark:border-white/20 text-indigo-600 focus:ring-indigo-500 w-5 h-5 mt-0.5 shrink-0"
                            />
                            <div>
                                <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                                    Status menu aktif dijual
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 leading-normal block mt-0.5">
                                    Jika dinonaktifkan, menu tidak akan muncul di layar kasir maupun QR meja.
                                </span>
                            </div>
                        </label>
                    </div>
                </form>
            </AcrylicModal>

            {/* ============================================================
                MODAL 3: TAMBAH MENU BARU
            ============================================================ */}
            <AcrylicModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                title="Tambah Menu Baru"
                subtitle="Isi data menu untuk dimasukkan ke katalog kasir dan pemesanan meja."
                maxWidth="max-w-xl"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsCreateModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={createProcessing}
                            onClick={handleSubmitCreate}
                        >
                            Tambah Menu
                        </SpecularButton>
                    </>
                }
            >
                <form onSubmit={handleSubmitCreate} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <AcrylicInput
                            label="Nama Menu"
                            value={createData.product_name}
                            onChange={(e) => setCreateData('product_name', e.target.value)}
                            placeholder="Contoh: Kopi Tubruk Robusta"
                            error={createErrors.product_name}
                            required
                        />
                        <AcrylicInput
                            label="Barcode (Scan / Ketik)"
                            value={createData.barcode}
                            onChange={(e) => setCreateData('barcode', e.target.value)}
                            placeholder="Contoh: 8991005"
                            inputClassName="font-mono text-indigo-700 dark:text-indigo-300"
                        />
                    </div>

                    <ProductImageUploader
                        key={`dash-create-img-${isCreateModalOpen ? 'open' : 'closed'}`}
                        label="Foto Menu (Opsional)"
                        currentImageUrl=""
                        selectedFile={createData.image}
                        onFileSelect={(file) => setCreateData('image', file)}
                        onRemove={() => setCreateData('image', null)}
                        error={createErrors.image || createErrors.image_url}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 block mb-1.5">
                                Kategori
                            </label>
                            <select
                                value={createData.category_id}
                                onChange={(e) => setCreateData('category_id', e.target.value)}
                                className="w-full bg-white dark:bg-[#08090D] border border-slate-300 dark:border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 min-h-[44px] shadow-xs"
                                required
                            >
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.category_name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <AcrylicInput
                            label="Stok Awal (Unit)"
                            type="number"
                            min="0"
                            value={createData.stock_qty}
                            onChange={(e) => setCreateData('stock_qty', parseInt(e.target.value) || 0)}
                            inputClassName="font-mono"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <AcrylicInput
                            label="Harga Modal HPP (Rp)"
                            type="number"
                            min="0"
                            value={createData.cost_price}
                            onChange={(e) => setCreateData('cost_price', e.target.value)}
                            placeholder="Contoh: 12000"
                            inputClassName="font-mono"
                            required
                        />
                        <AcrylicInput
                            label="Harga Jual (Rp)"
                            type="number"
                            min="0"
                            value={createData.selling_price}
                            onChange={(e) => setCreateData('selling_price', e.target.value)}
                            placeholder="Contoh: 18000"
                            inputClassName="font-mono"
                            required
                        />
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200 dark:border-white/[0.06]">
                        <label className="flex items-start gap-3.5 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={createData.requires_kitchen}
                                onChange={(e) => setCreateData('requires_kitchen', e.target.checked)}
                                className="rounded bg-white dark:bg-[#08090D] border-slate-300 dark:border-white/20 text-indigo-600 focus:ring-indigo-500 w-5 h-5 mt-0.5 shrink-0"
                            />
                            <div>
                                <span className="text-sm font-semibold text-slate-900 dark:text-white block">
                                    Memerlukan proses memasak di dapur
                                </span>
                                <span className="text-xs text-slate-500 dark:text-slate-400 leading-normal block mt-0.5">
                                    Centang untuk makanan yang dimasak. Kosongkan untuk minuman atau snack instan.
                                </span>
                            </div>
                        </label>
                    </div>
                </form>
            </AcrylicModal>

            {/* ============================================================
                MODAL 4: TAMBAH & KELOLA KATEGORI
            ============================================================ */}
            <AcrylicModal
                isOpen={isCreateCategoryModalOpen}
                onClose={() => setIsCreateCategoryModalOpen(false)}
                title="Kelola Kategori Menu"
                subtitle="Tambah atau kelola kategori untuk mengelompokkan makanan dan minuman."
                maxWidth="max-w-lg"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsCreateCategoryModalOpen(false)}
                        >
                            Tutup
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={categoryProcessing}
                            onClick={handleSubmitCategory}
                        >
                            + Tambah Kategori
                        </SpecularButton>
                    </>
                }
            >
                <div className="space-y-5">
                    <form onSubmit={handleSubmitCategory} className="space-y-4">
                        <AcrylicInput
                            label="Nama Kategori Baru"
                            value={categoryData.category_name}
                            onChange={(e) => setCategoryData('category_name', e.target.value)}
                            placeholder="Contoh: Kopi Spesial, Makanan Utama, Camilan"
                            error={categoryErrors.category_name}
                            required
                        />
                    </form>

                    <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                        <span className="text-xs font-bold text-slate-300 block">
                            Daftar Kategori Saat Ini ({categories.length}):
                        </span>
                        <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                            {categories.map((cat) => (
                                <div
                                    key={cat.id}
                                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-white">{cat.category_name}</span>
                                        <span className="px-2 py-0.5 rounded-full font-mono text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                                            {cat.products_count} menu
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenEditCategory(cat)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                                            title="Ubah nama kategori"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteCategory(cat)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                            title="Hapus kategori (hanya jika 0 menu)"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </AcrylicModal>

            {/* ============================================================
                MODAL 4B: UBAH NAMA KATEGORI
            ============================================================ */}
            <AcrylicModal
                isOpen={isEditCategoryModalOpen}
                onClose={() => setIsEditCategoryModalOpen(false)}
                title="Ubah Nama Kategori"
                subtitle={editingCategory ? `Kategori: ${editingCategory.category_name}` : ''}
                maxWidth="max-w-md"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsEditCategoryModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={editCategoryProcessing}
                            onClick={handleUpdateCategory}
                        >
                            Simpan Perubahan
                        </SpecularButton>
                    </>
                }
            >
                <form onSubmit={handleUpdateCategory} className="space-y-4">
                    <AcrylicInput
                        label="Nama Kategori"
                        value={editCategoryData.category_name}
                        onChange={(e) => setEditCategoryData('category_name', e.target.value)}
                        placeholder="Contoh: Kopi Spesial"
                        error={editCategoryErrors.category_name}
                        required
                    />
                </form>
            </AcrylicModal>

            {/* ============================================================
                MODAL 4C: CATAT BEBAN OPERASIONAL BARU
            ============================================================ */}
            <AcrylicModal
                isOpen={isExpenseModalOpen}
                onClose={() => setIsExpenseModalOpen(false)}
                title="Catat Beban Operasional"
                subtitle="Catat pengeluaran listrik, sewa, bahan baku, atau biaya harian kafe"
                maxWidth="max-w-md"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsExpenseModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="primary"
                            size="md"
                            loading={expenseProcessing}
                            onClick={handleSubmitExpense}
                        >
                            Simpan Beban
                        </SpecularButton>
                    </>
                }
            >
                <form onSubmit={handleSubmitExpense} className="space-y-4">
                    <AcrylicInput
                        label="Keperluan / Judul Biaya"
                        value={expenseData.title}
                        onChange={(e) => setExpenseData('title', e.target.value)}
                        placeholder="Contoh: Beli Es Batu Kristal 10 Sak, Token Listrik PLN"
                        error={expenseErrors.title}
                        required
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-300 block">Kategori</label>
                            <select
                                value={expenseData.category}
                                onChange={(e) => setExpenseData('category', e.target.value)}
                                className="w-full h-10 px-3 rounded-xl bg-[#08090D] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                                <option value="operasional">Operasional Harian</option>
                                <option value="bahan_baku">Bahan Baku Tambahan</option>
                                <option value="utilitas">Utilitas (Listrik/Air/Gas)</option>
                                <option value="gaji">Gaji / Upah Karyawan</option>
                                <option value="sewa">Sewa Tempat / Alat</option>
                                <option value="pemeliharaan">Pemeliharaan / Servis</option>
                                <option value="lainnya">Lainnya</option>
                            </select>
                        </div>

                        <AcrylicInput
                            label="Tanggal"
                            type="date"
                            value={expenseData.expense_date}
                            onChange={(e) => setExpenseData('expense_date', e.target.value)}
                            error={expenseErrors.expense_date}
                            required
                        />
                    </div>

                    <AcrylicInput
                        label="Nominal Pengeluaran (Rp)"
                        type="number"
                        min="1"
                        value={expenseData.amount}
                        onChange={(e) => setExpenseData('amount', e.target.value)}
                        placeholder="Contoh: 150000"
                        error={expenseErrors.amount}
                        required
                    />

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-300 block">Catatan Tambahan (Opsional)</label>
                        <textarea
                            value={expenseData.notes}
                            onChange={(e) => setExpenseData('notes', e.target.value)}
                            placeholder="Keterangan bon, nomor nota, atau detail pembelian..."
                            className="w-full h-20 p-3 rounded-xl bg-[#08090D] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
                        />
                    </div>
                </form>
            </AcrylicModal>

            {/* ============================================================
                MODAL 5: KONFIRMASI HAPUS PRODUK
            ============================================================ */}
            <AcrylicModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                title="Hapus Menu Ini?"
                subtitle={selectedProduct ? `Menu: ${selectedProduct.product_name}` : ''}
                maxWidth="max-w-md"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setIsDeleteModalOpen(false)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            variant="danger"
                            size="md"
                            onClick={handleConfirmDelete}
                        >
                            Ya, Hapus Menu
                        </SpecularButton>
                    </>
                }
            >
                <div className="space-y-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-slate-700 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-slate-200">
                    <div className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                        Menu ini akan dihapus dari daftar penjualan
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        Menu tidak akan lagi tampil di layar kasir maupun menu QR meja pelanggan.
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        Catatan transaksi dan laporan keuangan sebelumnya yang memuat menu ini tetap tersimpan dengan aman.
                    </p>
                </div>
            </AcrylicModal>

            {/* ============================================================
                MODAL 6: EDIT KAS & SHIFT (MODAL AWAL & KAS MASUK)
            ============================================================ */}
            <AcrylicModal
                isOpen={Boolean(editingShift)}
                onClose={() => setEditingShift(null)}
                title="Edit Modal Awal Shift"
                subtitle={editingShift ? `${editingShift.shift_name} • Kasir: ${editingShift.cashier?.full_name || '—'}` : ''}
                maxWidth="max-w-md"
                footer={
                    <>
                        <SpecularButton
                            variant="secondary"
                            size="md"
                            onClick={() => setEditingShift(null)}
                        >
                            Batal
                        </SpecularButton>
                        <SpecularButton
                            type="submit"
                            form="edit-shift-cash-form"
                            variant="primary"
                            size="md"
                            loading={shiftProcessing}
                        >
                            Simpan Modal
                        </SpecularButton>
                    </>
                }
            >
                <form id="edit-shift-cash-form" onSubmit={handleUpdateShift} className="space-y-4">
                    <AcrylicInput
                        label="Modal Awal Kasir (Rp)"
                        type="number"
                        min="0"
                        step="100"
                        required
                        value={shiftData.opening_cash}
                        onChange={(e) => setShiftData('opening_cash', e.target.value)}
                        error={shiftErrors.opening_cash}
                        inputClassName="font-mono font-bold"
                    />

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 dark:bg-[#090B12] dark:border-white/[0.08] space-y-1.5 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-600 dark:text-slate-400">Kas Masuk (Penjualan Tunai Otomatis):</span>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                +{formatRupiah(editingShift?.total_cash_sales || 0)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 dark:border-white/[0.06]">
                            <span className="text-slate-600 dark:text-slate-400 font-medium">Estimasi Total Kas Laci:</span>
                            <span className="font-mono font-bold text-sm text-[#4338CA] dark:text-indigo-300 tabular-nums">
                                {formatRupiah((Number(shiftData.opening_cash) || 0) + (Number(editingShift?.total_cash_sales) || 0))}
                            </span>
                        </div>
                    </div>

                    <AcrylicInput
                        label="Kas Fisik Akhir (Opsional, saat tutup shift)"
                        type="number"
                        min="0"
                        step="100"
                        value={shiftData.closing_cash_actual}
                        onChange={(e) => setShiftData('closing_cash_actual', e.target.value)}
                        placeholder="Kosongkan jika shift masih berjalan"
                        error={shiftErrors.closing_cash_actual}
                        inputClassName="font-mono"
                    />

                    <AcrylicInput
                        label="Catatan Penyesuaian (Opsional)"
                        value={shiftData.notes}
                        onChange={(e) => setShiftData('notes', e.target.value)}
                        placeholder="Misal: Koreksi kas masuk oleh admin"
                        error={shiftErrors.notes}
                    />
                </form>
            </AcrylicModal>
        </AdminAcrylicLayout>
    );
}
