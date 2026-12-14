import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Layers,
  Plus,
  Radio,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import type { MatchItem, SportSummary } from '../types';
import { SportIcon } from './SportIcon';

interface LiveLineupOrganizerProps {
  liveMatches: MatchItem[];
  visibleSports: SportSummary[];
  orderedStreamIds: string[];
  onChangeOrder: (nextIds: string[]) => void;
  onMoveToSlot: (matchId: string, targetIndex: number) => void;
  onToggleMatchInLineup: (matchId: string) => void;
  onResetOrder: () => void;
}

interface SwipeState {
  id: string;
  startX: number;
  startY: number;
  deltaX: number;
  lockedAxis: 'x' | 'y' | null;
}

export const LiveLineupOrganizer: React.FC<LiveLineupOrganizerProps> = ({
  liveMatches,
  visibleSports,
  orderedStreamIds,
  onChangeOrder,
  onMoveToSlot,
  onToggleMatchInLineup,
  onResetOrder,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [swipeState, setSwipeState] = useState<SwipeState | null>(null);
  const slotContainerRef = useRef<HTMLDivElement>(null);

  const liveMatchMap = useMemo(() => {
    const map = new Map<string, MatchItem>();
    for (const m of liveMatches) {
      map.set(m.id, m);
    }
    return map;
  }, [liveMatches]);

  // Active ordered live matches in the exact user-selected slot sequence
  const activeLineupMatches = useMemo(() => {
    const resolved: MatchItem[] = [];
    const seen = new Set<string>();
    for (const id of orderedStreamIds) {
      const m = liveMatchMap.get(id);
      if (m && !seen.has(id)) {
        seen.add(id);
        resolved.push(m);
      }
    }
    return resolved;
  }, [orderedStreamIds, liveMatchMap]);

  const activeSlotMap = useMemo(() => {
    const map = new Map<string, number>();
    activeLineupMatches.forEach((m, idx) => map.set(m.id, idx + 1));
    return map;
  }, [activeLineupMatches]);

  // Category counts from currently live matches
  const categoryTabs = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const m of liveMatches) {
      countMap.set(m.sportId, (countMap.get(m.sportId) || 0) + 1);
    }
    return visibleSports
      .map((s) => ({
        id: s.id,
        label: s.label,
        count: countMap.get(s.id) || 0,
      }))
      .filter((c) => c.count > 0 || categoryFilter === c.id);
  }, [liveMatches, visibleSports, categoryFilter]);

  const filteredAvailableMatches = useMemo(() => {
    if (categoryFilter === 'all') return liveMatches;
    return liveMatches.filter((m) => m.sportId === categoryFilter);
  }, [liveMatches, categoryFilter]);

  const moveItemByDelta = (fromIdx: number, delta: number) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= activeLineupMatches.length) return;
    const ids = activeLineupMatches.map((m) => m.id);
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    onChangeOrder(ids);
  };

  // Pointer drag reorder on mobile & desktop grip handles inside Active Lineup
  const handleGripPointerDown = (e: React.PointerEvent, matchId: string) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDraggingId(matchId);
  };

  const handleGripPointerMove = (e: React.PointerEvent) => {
    if (!draggingId || !slotContainerRef.current) return;
    const rows = Array.from(slotContainerRef.current.querySelectorAll<HTMLElement>('[data-slot-idx]'));
    for (const row of rows) {
      const rect = row.getBoundingClientRect();
      if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
        const idx = Number(row.dataset.slotIdx);
        if (!Number.isNaN(idx)) {
          setDragOverIdx(idx);
        }
        break;
      }
    }
  };

  const handleGripPointerUp = () => {
    if (draggingId !== null && dragOverIdx !== null) {
      onMoveToSlot(draggingId, dragOverIdx);
    }
    setDraggingId(null);
    setDragOverIdx(null);
  };

  // Horizontal swipe-to-select / swipe-to-remove on numbered category live list
  const handleRowPointerDown = (e: React.PointerEvent, id: string) => {
    // Ignore swipe start if tapping buttons/select inside row
    const target = e.target as HTMLElement;
    if (target.closest('button, select')) return;
    setSwipeState({
      id,
      startX: e.clientX,
      startY: e.clientY,
      deltaX: 0,
      lockedAxis: null,
    });
  };

  const handleRowPointerMove = (e: React.PointerEvent, id: string) => {
    if (!swipeState || swipeState.id !== id) return;
    const dx = e.clientX - swipeState.startX;
    const dy = e.clientY - swipeState.startY;
    let axis = swipeState.lockedAxis;
    if (!axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (axis === 'x') {
      const clamped = Math.max(-96, Math.min(96, dx));
      setSwipeState({ ...swipeState, lockedAxis: 'x', deltaX: clamped });
    } else if (axis === 'y') {
      setSwipeState(null);
    }
  };

  const handleRowPointerUp = (id: string) => {
    if (!swipeState || swipeState.id !== id) return;
    const inLineup = activeSlotMap.has(id);
    if (swipeState.deltaX >= 56 && !inLineup) {
      onToggleMatchInLineup(id);
    } else if (swipeState.deltaX <= -56 && inLineup) {
      onToggleMatchInLineup(id);
    }
    setSwipeState(null);
  };

  const selectAllInCategory = () => {
    const existing = activeLineupMatches.map((m) => m.id);
    const existingSet = new Set(existing);
    const toAdd = filteredAvailableMatches
      .map((m) => m.id)
      .filter((id) => !existingSet.has(id));
    if (toAdd.length > 0) {
      onChangeOrder([...existing, ...toAdd]);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Live Count Summary + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-[#0E131B] border border-slate-200 dark:border-white/[0.07] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-rose-500 shrink-0" />
          <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            <span className="font-mono font-bold text-slate-950 dark:text-white">
              {liveMatches.length}
            </span>{' '}
            Live Matches running now ·{' '}
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {activeLineupMatches.length}
            </span>{' '}
            placed in Front Grid
          </div>
        </div>

        <div className="flex items-center gap-2">
          {filteredAvailableMatches.length > 0 && (
            <button
              type="button"
              onClick={selectAllInCategory}
              className="min-h-[36px] px-3 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-500/25 cursor-pointer"
            >
              Add Visible ({filteredAvailableMatches.length})
            </button>
          )}
          {orderedStreamIds.length > 0 && (
            <button
              type="button"
              onClick={onResetOrder}
              className="apk-btn-3d min-h-[36px] px-3 rounded-xl text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Auto Order</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION A: Active Ordered Top Slots (Drag / Swipe / Drop Anywhere) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-emerald-500" />
            <span>Front Grid Order (Drag handle or choose slot # to place anywhere)</span>
          </h3>
        </div>

        {activeLineupMatches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
            No custom order pinned yet — Front Grid auto-fills from top live matches. Tap{' '}
            <strong>+</strong> or swipe right on any live match below to choose exact slot numbers.
          </div>
        ) : (
          <div ref={slotContainerRef} className="flex flex-col gap-2">
            {activeLineupMatches.map((match, idx) => {
              const isDragging = draggingId === match.id;
              const isDropTarget = dragOverIdx === idx && draggingId !== match.id;
              return (
                <div
                  key={match.id}
                  data-slot-idx={idx}
                  draggable
                  onDragStart={() => setDraggingId(match.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggingId) onMoveToSlot(draggingId, idx);
                    setDraggingId(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverIdx(null);
                  }}
                  className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 transition-all ${
                    isDragging
                      ? 'opacity-60 border border-emerald-500 bg-emerald-500/10'
                      : isDropTarget
                        ? 'ring-2 ring-emerald-500 border border-emerald-500 bg-emerald-500/10'
                        : 'apk-card-3d'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-2.5 flex-1">
                    {/* Touch + Mouse Drag Handle */}
                    <button
                      type="button"
                      onPointerDown={(e) => handleGripPointerDown(e, match.id)}
                      onPointerMove={handleGripPointerMove}
                      onPointerUp={handleGripPointerUp}
                      onPointerCancel={handleGripPointerUp}
                      aria-label={`Drag ${match.title} to reorder`}
                      className="touch-none min-h-[40px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-grab active:cursor-grabbing shrink-0"
                    >
                      <GripVertical className="w-4 h-4" />
                    </button>

                    <span className="font-mono tabular-nums text-xs font-bold text-emerald-600 dark:text-emerald-400 w-6 shrink-0">
                      #{idx + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {match.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {match.sportLabel} · {match.tournament}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1">
                    {/* Direct slot jump dropdown */}
                    <select
                      aria-label={`Place ${match.title} in slot`}
                      value={idx}
                      onChange={(e) => onMoveToSlot(match.id, Number(e.target.value))}
                      className="apk-btn-3d h-9 px-2 rounded-lg text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {activeLineupMatches.map((_, slotIdx) => (
                        <option key={slotIdx} value={slotIdx}>
                          Slot #{slotIdx + 1}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItemByDelta(idx, -1)}
                      aria-label="Move up"
                      className="apk-btn-3d min-h-[36px] min-w-[36px] rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={idx === activeLineupMatches.length - 1}
                      onClick={() => moveItemByDelta(idx, 1)}
                      aria-label="Move down"
                      className="apk-btn-3d min-h-[36px] min-w-[36px] rounded-lg text-slate-700 dark:text-slate-200 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMatchInLineup(match.id)}
                      aria-label={`Remove ${match.title} from Front Grid`}
                      className="apk-btn-3d min-h-[36px] min-w-[36px] rounded-lg text-rose-600 dark:text-rose-400 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION B: Category-Wise Numbered List of ALL Live Matches */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
            All Live Matches by Category (Swipe right → to add, Swipe left ← to remove)
          </h3>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === 'all'
                ? 'apk-btn-emerald-3d text-slate-950'
                : 'apk-btn-3d text-slate-700 dark:text-slate-200'
            }`}
          >
            All Live ({liveMatches.length})
          </button>

          {categoryTabs.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat.id
                  ? 'apk-btn-emerald-3d text-slate-950'
                  : 'apk-btn-3d text-slate-700 dark:text-slate-200'
              }`}
            >
              <SportIcon sportId={cat.id} className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
              <span className="font-mono tabular-nums opacity-80">{cat.count}</span>
            </button>
          ))}
        </div>

        {filteredAvailableMatches.length === 0 ? (
          <div className="rounded-xl bg-slate-50 dark:bg-[#0E131B] border border-slate-200 dark:border-white/[0.07] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No live matches in this category right now.
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden bg-white dark:bg-[#121720]">
            {filteredAvailableMatches.map((match, idx) => {
              const slotNum = activeSlotMap.get(match.id);
              const isSelected = Boolean(slotNum);
              const activeSwipe = swipeState?.id === match.id ? swipeState.deltaX : 0;

              return (
                <div
                  key={match.id}
                  onPointerDown={(e) => handleRowPointerDown(e, match.id)}
                  onPointerMove={(e) => handleRowPointerMove(e, match.id)}
                  onPointerUp={() => handleRowPointerUp(match.id)}
                  onPointerCancel={() => setSwipeState(null)}
                  style={{
                    transform: activeSwipe ? `translateX(${activeSwipe}px)` : undefined,
                  }}
                  className={`touch-pan-y flex items-center justify-between gap-3 px-3.5 py-3 transition-transform ${
                    isSelected ? 'bg-emerald-500/[0.06]' : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-3 flex-1">
                    <span className="font-mono tabular-nums text-xs font-bold text-slate-400 dark:text-slate-500 w-6 shrink-0">
                      {idx + 1}.
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {match.title}
                        </span>
                        {isSelected && (
                          <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            Top #{slotNum}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {match.sportLabel} · {match.tournament} ·{' '}
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {match.sportId === 'tennis' && (match.gameHome || match.gameAway)
                            ? `${match.homeScore}-${match.awayScore} (${match.gameHome}:${match.gameAway})`
                            : `${match.homeScore} - ${match.awayScore}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-1.5">
                    {activeLineupMatches.length > 0 && (
                      <select
                        aria-label={`Place ${match.title} directly into slot`}
                        value=""
                        onChange={(e) => {
                          if (e.target.value !== '') {
                            onMoveToSlot(match.id, Number(e.target.value));
                          }
                        }}
                        className="h-9 px-2 rounded-lg bg-slate-100 dark:bg-[#1A212C] border border-slate-200 dark:border-white/10 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <option value="">Place at...</option>
                        {Array.from({ length: activeLineupMatches.length + (isSelected ? 0 : 1) }).map(
                          (_, slotIdx) => (
                            <option key={slotIdx} value={slotIdx}>
                              Move to #{slotIdx + 1}
                            </option>
                          )
                        )}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleMatchInLineup(match.id)}
                      aria-label={isSelected ? `Remove ${match.title}` : `Select ${match.title}`}
                      className={`min-h-[40px] min-w-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        isSelected
                          ? 'apk-btn-emerald-3d text-slate-950'
                          : 'apk-btn-3d text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Selected</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Add</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
