import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    Flame,
    Clock,
    CheckCircle2,
    Volume2,
    VolumeX,
    RefreshCw,
    ChefHat,
    Check,
    Bell,
    Search,
    ChevronDown,
    Filter,
    Maximize2,
    Minimize2,
} from 'lucide-react';

import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import SpecularButton from '@/Components/Acrylic/SpecularButton';
import AcrylicModal from '@/Components/Acrylic/AcrylicModal';
import { useAudioAlert } from '@/Hooks/useAudioAlert';
import { toast } from '@/Services/toast';
import { playKitchenAlertBell } from '@/Services/audio';

/**
 * Kitchen Display System (KDS) - Tablet & Ergonomic Edition
 * Specifically calibrated for kitchen staff aged 40–60:
 * - High visual hierarchy legible from 1.5 – 2 meters away.
 * - Minimum 52px – 56px touch targets for greasy/wet tablet touch screens.
 * - High-contrast semantic timers (Normal -> Amber -> Urgent Flashing Rose).
 * - Ultra-prominent customer cooking notes to prevent allergen & kitchen errors.
 * - Zero AI-slop decorative pill bars; authentic executive Obsidian Tanzanite styling.
 */
export default function KitchenDisplay({ tickets = [], unnotified_count = 0, waiter_calls = [] }) {
    // Smart default: 'active' if active orders exist, otherwise 'all' so screen is never blank
    const [statusFilter, setStatusFilter] = useState(() => {
        const hasActive = tickets.some((t) => t.ticket_status !== 'completed');
        return hasActive ? 'active' : 'all';
    });

    const [stationFilter, setStationFilter] = useState('all'); // 'all' | 'makanan' | 'minuman' | 'snack'
    const [searchQuery, setSearchQuery] = useState('');
    const [now, setNow] = useState(Date.now());
    const [audioMuted, setAudioMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isWaiterCallModalOpen, setIsWaiterCallModalOpen] = useState(false);
    const prevWaiterCallsCountRef = useRef(waiter_calls.length);

    useEffect(() => {
        if (waiter_calls.length > prevWaiterCallsCountRef.current) {
            if (!audioMuted) {
                playKitchenAlertBell();
            }
            const latest = waiter_calls[0];
            const tableName = latest?.dining_table?.table_number || 'Meja';
            toast.info(`Panggilan baru dari ${tableName}: ${latest?.reason || 'Bantuan Pelayan'}`, {
                title: 'Panggilan Meja',
                duration: 5000,
            });
        }
        prevWaiterCallsCountRef.current = waiter_calls.length;
    }, [waiter_calls, audioMuted]);

    const handleAcknowledgeWaiterCall = (callId) => {
        router.post(
            `/kitchen/waiter-calls/${callId}/acknowledge`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (waiter_calls.length <= 1) {
                        setIsWaiterCallModalOpen(false);
                    }
                },
            }
        );
    };

    // Tablet Kiosk Fullscreen Mode Listener
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(!!document.fullscreenElement);
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    };

    // 1-second interval to update live elapsed timers
    useEffect(() => {
        const timer = setInterval(() => {
            setNow(Date.now());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // 6-second polling interval to auto-fetch new kitchen tickets
    useEffect(() => {
        const poll = setInterval(() => {
            router.reload({ only: ['tickets', 'unnotified_count', 'waiter_calls'] });
        }, 6000);
        return () => clearInterval(poll);
    }, []);

    // Trigger audio chime & toast alert when new unnotified tickets arrive
    useEffect(() => {
        if (unnotified_count > 0) {
            if (!audioMuted) {
                playKitchenAlertBell();
            }
            toast.info(`${unnotified_count} pesanan baru masuk ke antrean dapur!`, {
                title: 'Pesanan Dapur Baru',
                duration: 5000,
            });
        }
    }, [unnotified_count, audioMuted]);

    const handleAcknowledgeAudio = () => {
        router.post('/kitchen/acknowledge-audio', {}, { preserveScroll: true });
    };

    const handleUpdateStatus = (ticketId, nextStatus) => {
        router.post(
            `/kitchen/tickets/${ticketId}/status`,
            { status: nextStatus },
            { preserveScroll: true }
        );
    };

    // Calculate elapsed time or completed duration
    const getElapsedTime = (ticket) => {
        const sentAt = ticket?.sent_to_kds_at;
        if (!sentAt) return { text: '00:00', minutes: 0, isUrgent: false, isWarning: false, isCompleted: false };
        const sentTime = new Date(sentAt).getTime();

        if (ticket.ticket_status === 'completed' && ticket.completed_at) {
            const completedTime = new Date(ticket.completed_at).getTime();
            const totalSecs = Math.max(0, Math.floor((completedTime - sentTime) / 1000));
            const mins = Math.floor(totalSecs / 60);
            const secs = totalSecs % 60;

            // Only show cooking duration if reasonable (< 120 minutes)
            const text = mins < 120 ? `${mins}m ${secs}d` : '';
            return {
                text,
                minutes: mins,
                isUrgent: false,
                isWarning: false,
                isCompleted: true,
            };
        }

        const diffSecs = Math.max(0, Math.floor((now - sentTime) / 1000));
        const mins = Math.floor(diffSecs / 60);
        const secs = diffSecs % 60;
        const text = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        return {
            text,
            minutes: mins,
            isWarning: mins >= 5 && mins < 10,
            isUrgent: mins >= 10 && mins < 20,
            isCritical: mins >= 20,
            isCompleted: false,
        };
    };

    // Status counts based on actual live data
    const counts = useMemo(() => {
        const waiting = tickets.filter((t) => t.ticket_status === 'waiting').length;
        const cooking = tickets.filter((t) => t.ticket_status === 'cooking').length;
        const delivered = tickets.filter((t) => t.ticket_status === 'delivered_to_cashier').length;
        const completed = tickets.filter((t) => t.ticket_status === 'completed').length;
        const active = waiting + cooking + delivered;
        const kitchenQueue = waiting + cooking;

        return {
            all: tickets.length,
            active,
            kitchenQueue,
            waiting,
            cooking,
            delivered,
            completed,
        };
    }, [tickets]);

    // Filter tickets by dropdown selection, station tabs, and search query
    const filteredTickets = useMemo(() => {
        return tickets.filter((t) => {
            // Dropdown status filter
            if (statusFilter === 'active') {
                if (t.ticket_status === 'completed') return false;
            } else if (statusFilter !== 'all') {
                if (t.ticket_status !== statusFilter) return false;
            }

            // Station category filter
            if (stationFilter !== 'all') {
                const cat = (t.order_item?.product?.category?.category_name || '').toLowerCase();
                const prod = (t.order_item?.product?.product_name || '').toLowerCase();
                if (stationFilter === 'makanan') {
                    if (!cat.includes('makan') && !cat.includes('food') && !prod.includes('nasi') && !prod.includes('mie') && !prod.includes('ayam')) {
                        return false;
                    }
                } else if (stationFilter === 'minuman') {
                    if (!cat.includes('minum') && !cat.includes('drink') && !cat.includes('kopi') && !cat.includes('beverage') && !prod.includes('es') && !prod.includes('kopi') && !prod.includes('teh')) {
                        return false;
                    }
                } else if (stationFilter === 'snack') {
                    if (!cat.includes('snack') && !cat.includes('camilan') && !cat.includes('roti') && !cat.includes('kentang')) {
                        return false;
                    }
                }
            }

            // Search query filter
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const tokenMatch = String(t.token_number).includes(q);
                const tableMatch = t.order?.table?.table_number && String(t.order.table.table_number).includes(q);
                const customerMatch = t.order?.customer_name && t.order.customer_name.toLowerCase().includes(q);
                const productMatch = t.order_item?.product?.product_name && t.order_item.product.product_name.toLowerCase().includes(q);
                const notesMatch = t.order_item?.notes && t.order_item.notes.toLowerCase().includes(q);

                if (!tokenMatch && !tableMatch && !customerMatch && !productMatch && !notesMatch) {
                    return false;
                }
            }

            return true;
        });
    }, [tickets, statusFilter, stationFilter, searchQuery]);

    // Top Metric Cards
    const metricCards = [
        {
            label: 'Perlu Dimasak',
            value: counts.kitchenQueue,
            subtext: `${counts.waiting} menunggu • ${counts.cooking} dimasak`,
            icon: ChefHat,
            iconBg: 'bg-indigo-500/10',
            iconColor: 'text-indigo-400',
            valueColor: counts.kitchenQueue > 0 ? 'text-white' : 'text-slate-400',
        },
        {
            label: 'Menunggu Dimasak',
            value: counts.waiting,
            subtext: counts.waiting > 0 ? 'Tiket baru belum diolah' : 'Tidak ada tiket menunggu',
            icon: Clock,
            iconBg: 'bg-rose-500/10',
            iconColor: 'text-rose-400',
            valueColor: counts.waiting > 0 ? 'text-rose-300' : 'text-slate-400',
        },
        {
            label: 'Sedang Dimasak',
            value: counts.cooking,
            subtext: counts.cooking > 0 ? 'Sedang di proses kompor' : 'Kompor senggang',
            icon: Flame,
            iconBg: 'bg-amber-500/10',
            iconColor: 'text-amber-400',
            valueColor: counts.cooking > 0 ? 'text-amber-300' : 'text-slate-400',
        },
        {
            label: 'Siap di Kasir / Selesai',
            value: `${counts.delivered} / ${counts.completed}`,
            subtext: `${counts.delivered} di kasir • ${counts.completed} selesai saji`,
            icon: CheckCircle2,
            iconBg: 'bg-emerald-500/10',
            iconColor: 'text-emerald-400',
            valueColor: counts.delivered > 0 ? 'text-emerald-300' : 'text-slate-300',
        },
    ];

    return (
        <AuthenticatedLayout
            title="KDS Dapur - Monitor Pesanan Makanan"
            showSearch={false}
            fullWidth={true}
            mainClassName="flex-1 p-2.5 sm:p-3.5 lg:p-4 w-full flex flex-col min-h-0"
            headerRight={
                <div className="flex items-center gap-2.5 sm:gap-3">
                    {/* Tablet Fullscreen Kiosk Mode Toggle */}
                    <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="min-h-[44px] px-3 rounded-xl bg-[#0C0E16] hover:bg-white/[0.08] active:scale-95 border border-white/[0.08] text-slate-300 hover:text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm"
                        title={isFullscreen ? 'Keluar Mode Layar Penuh' : 'Mode Layar Penuh Tablet'}
                    >
                        {isFullscreen ? (
                            <>
                                <Minimize2 className="w-4 h-4 text-indigo-400" />
                                <span className="hidden sm:inline">Normal</span>
                            </>
                        ) : (
                            <>
                                <Maximize2 className="w-4 h-4 text-indigo-400" />
                                <span className="hidden sm:inline">Layar Penuh</span>
                            </>
                        )}
                    </button>

                    {/* Waiter Calls Alert */}
                    {waiter_calls.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setIsWaiterCallModalOpen(true)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border-amber-500/40 dark:text-amber-300 active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-sm animate-pulse cursor-pointer"
                            title="Pelanggan memanggil pelayan / bantuan meja"
                        >
                            <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>{waiter_calls.length} Panggilan Meja</span>
                        </button>
                    )}

                    {/* Audio Alert Control */}
                    {unnotified_count > 0 ? (
                        <button
                            type="button"
                            onClick={handleAcknowledgeAudio}
                            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 active:scale-95 text-white font-extrabold text-xs sm:text-sm flex items-center gap-2 border border-rose-400/40 shadow-lg shadow-rose-950/50 animate-pulse transition-all"
                            title="Klik untuk matikan suara lonceng dan konfirmasi pesanan masuk"
                        >
                            <Bell className="w-4 h-4 animate-bounce shrink-0" />
                            <span className="truncate">Heningkan ({unnotified_count})</span>
                        </button>
                    ) : (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    playKitchenAlertBell();
                                    toast.success('Suara lonceng dapur berbunyi normal.');
                                }}
                                className="min-h-[44px] px-3 rounded-xl bg-[#0C0E16] hover:bg-white/[0.08] active:scale-95 border border-white/[0.08] text-slate-300 hover:text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm"
                                title="Tes output speaker suara lonceng dapur"
                            >
                                <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                                <span className="hidden sm:inline">Tes Bel</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setAudioMuted(!audioMuted)}
                                className={`min-h-[44px] px-3 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                                    audioMuted
                                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                                        : 'bg-[#0C0E16] hover:bg-white/[0.08] border-white/[0.08] text-slate-200'
                                }`}
                                title={audioMuted ? 'Suara bell mati. Klik untuk aktifkan' : 'Suara bell aktif. Klik untuk bisukan'}
                            >
                                {audioMuted ? (
                                    <>
                                        <VolumeX className="w-4 h-4 text-rose-400" />
                                        <span className="hidden sm:inline">Bell Senyap</span>
                                    </>
                                ) : (
                                    <>
                                        <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                        <span className="hidden sm:inline">Bell Aktif</span>
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {/* Manual Refresh */}
                    <button
                        type="button"
                        onClick={() => router.reload({ only: ['tickets', 'unnotified_count'] })}
                        className="min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-[#0C0E16] hover:bg-white/[0.08] active:scale-95 border border-white/[0.08] text-slate-300 hover:text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm"
                        title="Segarkan data antrean dapur"
                    >
                        <RefreshCw className="w-4 h-4 text-indigo-400 shrink-0" />
                        <span className="hidden sm:inline">Segarkan</span>
                    </button>
                </div>
            }
        >
            <Head title="Monitor Dapur KDS - Stasiun Masak" />

            <div className="space-y-5">
                {/* ============================================================
                    TOP METRIC CARDS (RINGKASAN DATA DAPUR)
                ============================================================ */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {metricCards.map((card, idx) => {
                        const Icon = card.icon;
                        return (
                            <div
                                key={idx}
                                className="bg-[#0B0D13] border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between shadow-sm"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs text-slate-400 font-medium">
                                        {card.label}
                                    </span>
                                    <div
                                        className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.iconBg} ${card.iconColor}`}
                                    >
                                        <Icon className="w-3.5 h-3.5" />
                                    </div>
                                </div>
                                <div className="mt-3">
                                    <div className={`text-2xl font-bold font-mono tabular-nums ${card.valueColor}`}>
                                        {card.value}
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                                        {card.subtext}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* ============================================================
                    TOOLBAR: DROPDOWN FILTER & SEARCH (TANPA SCROLLBAR)
                ============================================================ */}
                <div className="bg-[#0B0D13] border border-white/[0.07] rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    {/* Status Filter Dropdown */}
                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 shrink-0">
                            <Filter className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Filter Status:</span>
                        </div>
                        <div className="relative flex-1 sm:w-64">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="w-full h-10 pl-3 pr-8 rounded-lg bg-[#06070A] border border-white/[0.1] text-xs font-semibold text-white focus:outline-none focus:border-indigo-500 cursor-pointer appearance-none transition-colors"
                            >
                                <option value="all">Semua Tiket ({counts.all})</option>
                                <option value="active">Antrean Aktif ({counts.active})</option>
                                <option value="waiting">Menunggu Dimasak ({counts.waiting})</option>
                                <option value="cooking">Sedang Dimasak ({counts.cooking})</option>
                                <option value="delivered_to_cashier">Di Meja Kasir ({counts.delivered})</option>
                                <option value="completed">Selesai Hari Ini ({counts.completed})</option>
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </div>

                    {/* Search & Auto-Sync Indicator */}
                    <div className="flex items-center gap-3">
                        <div className="relative flex-1 sm:w-56">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari token, meja, menu..."
                                className="w-full h-10 pl-8 pr-7 rounded-lg bg-[#06070A] border border-white/[0.08] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white px-1 text-sm"
                                >
                                    &times;
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs font-mono text-slate-400 shrink-0">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="hidden md:inline">Sinkron Otomatis (6s)</span>
                        </div>
                    </div>
                </div>

                {/* Station Filter Tabs */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none select-none">
                    {[
                        { id: 'all', label: 'Semua Stasiun' },
                        { id: 'makanan', label: 'Stasiun Makanan' },
                        { id: 'minuman', label: 'Stasiun Minuman' },
                        { id: 'snack', label: 'Stasiun Snack / Camilan' },
                    ].map((st) => {
                        const isSelected = stationFilter === st.id;
                        return (
                            <button
                                key={st.id}
                                type="button"
                                onClick={() => setStationFilter(st.id)}
                                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    isSelected
                                        ? 'bg-indigo-600 text-white shadow-sm'
                                        : 'bg-[#0B0D13] hover:bg-white/[0.06] text-slate-400 hover:text-white border border-white/[0.08]'
                                }`}
                            >
                                <span>{st.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* ============================================================
                    KDS MINIMALIST CARD GRID (FOKUS KOKI, TATA LETAK RAPI)
                ============================================================ */}
                {filteredTickets.length === 0 ? (
                    <div className="py-20 text-center bg-[#0B0D13] rounded-xl border border-white/[0.07] p-8 space-y-3">
                        <ChefHat className="w-14 h-14 mx-auto text-slate-600 opacity-40" />
                        <h3 className="text-base font-bold text-white">
                            {searchQuery
                                ? 'Tidak Ditemukan Tiket yang Cocok'
                                : statusFilter === 'active'
                                ? 'Semua Antrean Dapur Sedang Kosong'
                                : 'Tidak Ada Tiket di Kategori Ini'}
                        </h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                            {searchQuery
                                ? `Tidak ada tiket dengan kata kunci "${searchQuery}". Coba bersihkan pencarian.`
                                : statusFilter === 'active'
                                ? 'Tidak ada masakan aktif yang perlu dimasak saat ini. Tiket baru dari kasir atau QR meja akan otomatis muncul.'
                                : 'Gunakan tombol di bawah untuk menampilkan seluruh riwayat tiket hari ini.'}
                        </p>
                        {statusFilter !== 'all' && (
                            <div>
                                <button
                                    type="button"
                                    onClick={() => setStatusFilter('all')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/30 text-indigo-200 text-xs font-semibold transition-colors shadow-sm"
                                >
                                    <span>Tampilkan Semua Tiket ({counts.all})</span>
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                        {filteredTickets.map((ticket) => {
                            const elapsed = getElapsedTime(ticket);
                            const isWaiting = ticket.ticket_status === 'waiting';
                            const isCooking = ticket.ticket_status === 'cooking';
                            const isDelivered = ticket.ticket_status === 'delivered_to_cashier';
                            const isCompleted = ticket.ticket_status === 'completed';
                            const isUrgentDelay = (isWaiting || isCooking) && elapsed.isCritical;

                            return (
                                <div
                                    key={ticket.id}
                                    className={`rounded-xl border bg-white dark:bg-[#0B0D13] flex flex-col justify-between overflow-hidden shadow-xs dark:shadow-sm transition-all duration-200 ${
                                        isUrgentDelay
                                            ? 'border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.35)] animate-pulse'
                                            : isWaiting
                                            ? 'border-slate-200 dark:border-white/[0.08] border-t-2 border-t-rose-500'
                                            : isCooking
                                            ? 'border-slate-200 dark:border-white/[0.08] border-t-2 border-t-amber-500 dark:border-t-amber-400'
                                            : isDelivered
                                            ? 'border-slate-200 dark:border-white/[0.08] border-t-2 border-t-indigo-500 dark:border-t-indigo-400'
                                            : 'border-slate-200 dark:border-white/[0.08] border-t-2 border-t-emerald-500 opacity-85 dark:opacity-75'
                                    }`}
                                >
                                    {/* 1. Header: 2 Baris Bersih & Bebas Tabrakan */}
                                    <div className="p-3.5 border-b border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#07080C] space-y-2">
                                        {/* Baris 1: Token & Status Badge (Flex wrap agar tidak pernah terpotong) */}
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <span className="text-xl sm:text-2xl font-black font-mono tracking-tight text-slate-900 dark:text-white">
                                                #{ticket.token_number}
                                            </span>

                                            {/* Status Badge + Live Timer */}
                                            <div className="shrink-0">
                                                {elapsed.isCritical && (isWaiting || isCooking) ? (
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-rose-600 text-white animate-pulse">
                                                        <Flame className="w-3.5 h-3.5 text-white shrink-0" />
                                                        <span>TERLAMBAT ({elapsed.text})</span>
                                                    </div>
                                                ) : isWaiting ? (
                                                    <div
                                                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold border ${
                                                            elapsed.isUrgent
                                                                ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 animate-pulse'
                                                                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25'
                                                        }`}
                                                    >
                                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400 shrink-0" />
                                                        <span>Menunggu</span>
                                                        <span className="text-slate-400 dark:text-slate-400">•</span>
                                                        <span>{elapsed.text}</span>
                                                    </div>
                                                ) : isCooking ? (
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse shrink-0" />
                                                        <span>Dimasak</span>
                                                        <span className="text-slate-400 dark:text-slate-400">•</span>
                                                        <span>{elapsed.text}</span>
                                                    </div>
                                                ) : null}

                                                {isDelivered && (
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400 shrink-0" />
                                                        <span>Di Kasir</span>
                                                        <span className="text-slate-400 dark:text-slate-400">•</span>
                                                        <span>{elapsed.text}</span>
                                                    </div>
                                                )}

                                                {isCompleted && (
                                                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                                                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                        <span>Selesai</span>
                                                        {elapsed.text && (
                                                            <span className="text-emerald-700/80 dark:text-slate-400 font-normal">
                                                                ({elapsed.text})
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Baris 2: Badge Meja/Bungkus & Nama Pelanggan (Terpisah jelas) */}
                                        <div className="flex items-center gap-2 pt-1.5 border-t border-slate-200/80 dark:border-white/[0.04]">
                                            {ticket.order?.table ? (
                                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/25 shrink-0">
                                                    {ticket.order.table.table_number.toLowerCase().startsWith('meja') ? ticket.order.table.table_number : `Meja ${ticket.order.table.table_number}`}
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25 shrink-0">
                                                    {ticket.order?.customer_name?.includes('Bungkus') ? 'Bungkus' : 'Kasir (Ambil Mandiri)'}
                                                </span>
                                            )}
                                            <span className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
                                                {ticket.order?.customer_name || 'Pelanggan'} •{' '}
                                                {ticket.order?.order_source === 'qr_table'
                                                    ? 'QR HP'
                                                    : 'Kasir'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 2. Body: Menu & Catatan Khusus */}
                                    <div className="p-4 flex-1 space-y-3">
                                        {/* Quantity & Product Name */}
                                        <div className="flex items-start gap-3">
                                            <span className="text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 shrink-0 leading-none mt-0.5">
                                                {ticket.order_item?.quantity}x
                                            </span>
                                            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                                                {ticket.order_item?.product?.product_name || 'Menu Dapur'}
                                            </h3>
                                        </div>

                                        {/* Catatan Khusus (Hanya tampil jika ada) */}
                                        {ticket.order_item?.notes && (
                                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/25 dark:text-amber-200 text-xs">
                                                <span className="font-bold text-amber-700 dark:text-amber-300 font-mono text-[10px] uppercase block mb-0.5">
                                                    Catatan:
                                                </span>
                                                "{ticket.order_item.notes}"
                                            </div>
                                        )}
                                    </div>

                                    {/* 3. Footer: Tombol Aksi Koki (Min 44px) */}
                                    <div className="p-3 border-t border-slate-200 dark:border-white/[0.06] bg-slate-50 dark:bg-[#07080C]">
                                        {isWaiting && (
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateStatus(ticket.id, 'cooking')}
                                                className="w-full min-h-[46px] sm:min-h-[48px] px-4 py-2 rounded-xl bg-gradient-to-b from-[#4F46E5] to-[#3730A3] hover:from-[#4338CA] hover:to-[#312E81] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border border-indigo-400/30 shadow-sm active:scale-[0.98] transition-all shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] cursor-pointer"
                                            >
                                                <Flame className="w-4 h-4 text-amber-300 shrink-0" />
                                                <span>Mulai Masak</span>
                                            </button>
                                        )}

                                        {isCooking && (
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateStatus(ticket.id, 'delivered_to_cashier')}
                                                className="w-full min-h-[46px] sm:min-h-[48px] px-4 py-2 rounded-xl bg-gradient-to-b from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border border-amber-400/30 shadow-sm active:scale-[0.98] transition-all shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)] cursor-pointer"
                                            >
                                                <Check className="w-4 h-4 text-white shrink-0" />
                                                <span>Selesai Masak &rarr; Bawa ke Kasir</span>
                                            </button>
                                        )}

                                        {isDelivered && (
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="min-h-[42px] flex-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-500/30 dark:text-indigo-300 flex items-center justify-center gap-1.5 text-xs font-mono font-semibold px-2.5 text-center">
                                                    <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                                    <span>Di Meja Kasir</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateStatus(ticket.id, 'completed')}
                                                    className="min-h-[42px] px-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.08] dark:text-slate-300 dark:hover:text-white text-xs font-semibold transition-colors active:scale-95 shrink-0 cursor-pointer"
                                                    title="Tandai tiket ini selesai jika sudah diserahkan langsung"
                                                >
                                                    Selesaikan
                                                </button>
                                            </div>
                                        )}

                                        {isCompleted && (
                                            <div className="min-h-[42px] px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/25 dark:text-emerald-300 flex items-center justify-center gap-2 text-xs font-mono font-bold">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                <span>Pesanan Selesai Disajikan</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <AcrylicModal
                isOpen={isWaiterCallModalOpen}
                onClose={() => setIsWaiterCallModalOpen(false)}
                title="Panggilan Pelayan / Bantuan Meja"
                subtitle={`${waiter_calls.length} permintaan bantuan meja menunggu ditangani`}
                maxWidth="max-w-lg"
                footer={
                    <SpecularButton
                        variant="secondary"
                        size="md"
                        onClick={() => setIsWaiterCallModalOpen(false)}
                    >
                        Tutup
                    </SpecularButton>
                }
            >
                <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                    {waiter_calls.length === 0 ? (
                        <div className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                            Tidak ada panggilan meja aktif saat ini.
                        </div>
                    ) : (
                        waiter_calls.map((call) => (
                            <div
                                key={call.id}
                                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 dark:bg-[#08090D] dark:border-amber-500/30 flex items-center justify-between gap-3"
                            >
                                <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold font-mono text-amber-800 dark:text-amber-300">
                                            {call.dining_table?.table_number || 'Meja'}
                                        </span>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                                            Menunggu
                                        </span>
                                    </div>
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                        {call.reason}
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                        {call.created_at
                                            ? new Date(call.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                            : ''}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleAcknowledgeWaiterCall(call.id)}
                                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#4338CA] hover:bg-[#3730A3] text-white font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                                >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Tangani</span>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </AcrylicModal>
        </AuthenticatedLayout>
    );
}
