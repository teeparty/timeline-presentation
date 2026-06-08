import React from 'react';
import { 
  Plus, Trash2, Copy, Move, GripVertical, Settings, 
  HelpCircle, Volume2, VolumeX, PlusCircle, ArrowDown, Shuffle,
  Palette, Sliders, Check, SlidersHorizontal, Lock, Unlock, Clock,
  Eye, EyeOff
} from 'lucide-react';
import { Period, Transition, SubTimer, ScheduleItem } from '../types';
import { 
  colorMap, 
  resolveSubTimerColors, 
  resolvePeriodColors,
  getSavedCustomColors,
  saveCustomColor,
  removeSavedCustomColor
} from '../lib/colors';

interface SpreadsheetViewProps {
  baseStartTime: string;
  setBaseStartTime: (time: string) => void;
  items: ScheduleItem[];
  setItems: (items: ScheduleItem[]) => void;
  onSubTimerClick: (sub: SubTimer, mode: 'edit' | 'view') => void;
  onAddSubTimer: (periodId: string) => void;
  onDuplicateSubTimer: (periodId: string, sub: SubTimer) => void;
  onRemoveSubTimer: (periodId: string, subId: string) => void;
  onDuplicatePeriod: (periodId: string) => void;
  onRemoveItem: (id: string) => void;
  readOnly?: boolean;
  onUnlock?: () => void;
  onSave?: () => void;
}

export default function SpreadsheetView({
  baseStartTime,
  setBaseStartTime,
  items,
  setItems,
  onSubTimerClick,
  onAddSubTimer,
  onDuplicateSubTimer,
  onRemoveSubTimer,
  onDuplicatePeriod,
  onRemoveItem,
  readOnly = false,
  onUnlock,
  onSave,
}: SpreadsheetViewProps) {
  
  // Active Cell Menu popover tracker
  const [activeCellMenu, setActiveCellMenu] = React.useState<{ itemId: string; cellType: 'type' | 'name' | 'time' | 'subtimers' } | null>(null);

  // DRAG AND DROP SUB-TIMERS (Moves them from one period to another)
  const [isDraggingOverId, setIsDraggingOverId] = React.useState<string | null>(null);

  // ROW DRAG AND DROP
  const [draggingRowIndex, setDraggingRowIndex] = React.useState<number | null>(null);
  const [dragOverRowIndex, setDragOverRowIndex] = React.useState<number | null>(null);

  const [savedColors, setSavedColors] = React.useState<string[]>(() => getSavedCustomColors());

  const [lockedGridScale, setLockedGridScale] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem('bell_locked_grid_scale');
      return saved ? parseFloat(saved) : 1.5;
    } catch {
      return 1.5;
    }
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_locked_grid_scale', String(lockedGridScale));
    } catch {}
  }, [lockedGridScale]);

  // Close menus when clicking outside
  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.cell-settings-container')) {
        setActiveCellMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  React.useEffect(() => {
    const handleUpdate = () => {
      setSavedColors(getSavedCustomColors());
    };
    window.addEventListener('custom-colors-updated', handleUpdate);
    return () => window.removeEventListener('custom-colors-updated', handleUpdate);
  }, []);

  // CELL MENU ACTIONS
  const toggleRowVoice = (itemId: string, currentVal: boolean) => {
    const updated = items.map(itm => 
      itm.id === itemId ? { ...itm, voiceDisabled: !currentVal } : itm
    );
    setItems(updated);
  };

  const toggleItemDeclutter = (itemId: string) => {
    const updated = items.map(itm => 
      itm.id === itemId ? { ...itm, decluttered: !itm.decluttered } : itm
    );
    setItems(updated);
  };

  const renameItem = (itemId: string, newName: string) => {
    const updated = items.map(itm => 
      itm.id === itemId ? { ...itm, name: newName } : itm
    );
    setItems(updated);
  };

  const shiftPeriodSubtimers = (periodId: string, diffMinutes: number) => {
    const updated = items.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        if (period.subTimers.length === 0) return itm;
        // Shift time of the last sub-timer or split additions
        const copySubs = [...period.subTimers];
        const lastIdx = copySubs.length - 1;
        const newDur = Math.max(1, copySubs[lastIdx].duration + diffMinutes);
        copySubs[lastIdx] = { ...copySubs[lastIdx], duration: newDur };
        return { ...period, subTimers: copySubs };
      }
      return itm;
    });
    setItems(updated);
  };

  const tweakTransitionDuration = (itemId: string, diff: number) => {
    const updated = items.map(itm => {
      if (itm.id === itemId && itm.type === 'transition') {
        const trans = itm as Transition;
        return { ...trans, duration: Math.max(0.5, trans.duration + diff) };
      }
      return itm;
    });
    setItems(updated);
  };

  const equalizeSubTimers = (periodId: string) => {
    const updated = items.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        if (period.subTimers.length === 0) return itm;
        const totalMin = period.subTimers.reduce((s, b) => s + b.duration, 0);
        const count = period.subTimers.length;
        const equalized = Math.round((totalMin / count) * 10) / 10;
        const updatedSubs = period.subTimers.map(sub => ({
          ...sub,
          duration: equalized
        }));
        return { ...period, subTimers: updatedSubs };
      }
      return itm;
    });
    setItems(updated);
  };

  const scrambleSubTimerColors = (periodId: string) => {
    const presetPalette = ['indigo', 'sky', 'emerald', 'amber', 'rose', 'purple', 'teal', 'violet', 'fuchsia'];
    const updated = items.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        const updatedSubs = period.subTimers.map((sub) => ({
          ...sub,
          color: presetPalette[Math.floor(Math.random() * presetPalette.length)]
        }));
        return { ...period, subTimers: updatedSubs };
      }
      return itm;
    });
    setItems(updated);
  };

  const toggleAllSubtimerVoices = (periodId: string, enabledVal: boolean) => {
    const updated = items.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        const updatedSubs = period.subTimers.map(sub => ({
          ...sub,
          voiceDisabled: !enabledVal
        }));
        return { ...period, subTimers: updatedSubs };
      }
      return itm;
    });
    setItems(updated);
  };

  const handleRowDragStart = (e: React.DragEvent, index: number) => {
    setDraggingRowIndex(index);
    e.dataTransfer.setData('application/json-row', String(index));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleRowDragOver = (e: React.DragEvent, index: number) => {
    if (draggingRowIndex === null) return;
    e.preventDefault();
    setDragOverRowIndex(index);
  };

  const handleRowDrop = (e: React.DragEvent, targetIndex: number) => {
    if (draggingRowIndex === null) return;
    e.preventDefault();
    if (draggingRowIndex !== targetIndex) {
      const updated = [...items];
      const [draggedItem] = updated.splice(draggingRowIndex, 1);
      updated.splice(targetIndex, 0, draggedItem);
      setItems(updated);
    }
    setDraggingRowIndex(null);
    setDragOverRowIndex(null);
  };

  const handleRowDragEnd = () => {
    setDraggingRowIndex(null);
    setDragOverRowIndex(null);
  };

  const handleDragStart = (e: React.DragEvent, subId: string, sourcePeriodId: string) => {
    e.dataTransfer.setData('text/plain', JSON.stringify({ subId, sourcePeriodId }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, periodId: string) => {
    e.preventDefault();
    setIsDraggingOverId(periodId);
  };

  const handleDragLeave = () => {
    setIsDraggingOverId(null);
  };

  const handleDrop = (e: React.DragEvent, targetPeriodId: string) => {
    e.preventDefault();
    setIsDraggingOverId(null);
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (!dataStr) return;
      
      const { subId, sourcePeriodId } = JSON.parse(dataStr);
      if (!subId || !sourcePeriodId) return;
      if (sourcePeriodId === targetPeriodId) return; // same period, let's keep array order or reorder if dragged inside in future.

      // Find the moving sub-timer
      const sourcePeriodIndex = items.findIndex(item => item.id === sourcePeriodId && item.type === 'period');
      if (sourcePeriodIndex === -1) return;
      const sourcePeriod = items[sourcePeriodIndex] as Period;
      const subTimerToMove = sourcePeriod.subTimers.find(sub => sub.id === subId);
      if (!subTimerToMove) return;

      // Filter out moved sub-timer from source
      const updatedSourceSubTimers = sourcePeriod.subTimers.filter(sub => sub.id !== subId);

      // Add to target period
      const updatedItems = items.map(item => {
        if (item.id === sourcePeriodId && item.type === 'period') {
          return { ...item, subTimers: updatedSourceSubTimers };
        }
        if (item.id === targetPeriodId && item.type === 'period') {
          return { ...item, subTimers: [...item.subTimers, subTimerToMove] };
        }
        return item;
      });

      setItems(updatedItems);
    } catch (err) {
      console.error('Drag drop failed:', err);
    }
  };

  // SPREADSHEET ROW CREATORS
  const handleAddPeriod = () => {
    const newPeriod: Period = {
      id: 'period_' + Date.now() + Math.random().toString(36).substr(2, 5),
      type: 'period',
      name: `Period ${items.filter(i => i.type === 'period').length + 1}`,
      subTimers: [
        {
          id: 'sub_' + Date.now() + '_1',
          name: 'Introduction',
          duration: 10,
          color: 'indigo',
          description: 'Ready student notebooks and introduce today\'s objective.',
        },
        {
          id: 'sub_' + Date.now() + '_2',
          name: 'Practice Activity',
          duration: 25,
          color: 'sky',
          description: 'In-class work session on topic exercises.',
        }
      ],
    };
    setItems([...items, newPeriod]);
  };

  const handleAddTransition = () => {
    const newTransition: Transition = {
      id: 'transition_' + Date.now() + Math.random().toString(36).substr(2, 5),
      type: 'transition',
      name: 'Passing Break',
      duration: 5,
    };
    setItems([...items, newTransition]);
  };

  // Helper: compute dynamic start and end times cascade
  const computedTimes = React.useMemo(() => {
    // Parse base start time
    let [baseH, baseM] = baseStartTime.split(':').map(Number);
    if (isNaN(baseH)) baseH = 8;
    if (isNaN(baseM)) baseM = 0;

    let currentMinutesOfDay = baseH * 60 + baseM;

    const formatMinutes = (mOfDay: number) => {
      const h = Math.floor(mOfDay / 60) % 24;
      const m = Math.floor(mOfDay % 60);
      const ampm = h >= 12 ? 'PM' : 'AM';
      const displayH = h % 12 === 0 ? 12 : h % 12;
      return `${displayH.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
    };

    return items.map((item) => {
      const startStr = formatMinutes(currentMinutesOfDay);
      
      let duration = 0;
      if (item.type === 'period') {
        duration = item.subTimers.reduce((acc, sub) => acc + sub.duration, 0);
      } else {
        duration = item.duration;
      }

      const endMinutes = currentMinutesOfDay + duration;
      const endStr = formatMinutes(endMinutes);

      // Retain cumulative time tracking state
      const entry = {
        id: item.id,
        startStr,
        endStr,
        durationMinutes: duration,
        startMinutes: currentMinutesOfDay,
        endMinutes: endMinutes
      };

      currentMinutesOfDay = endMinutes;
      return entry;
    });
  }, [baseStartTime, items]);

  if (false && readOnly) {
    const visibleItems = items.filter((item) => {
      if (item.type === 'transition') {
        const nameLower = (item.name || '').toLowerCase();
        if (nameLower.includes('passing') || nameLower.includes('gap') || !item.name) {
          return false;
        }
      }
      return true;
    });

    const formatBillboardTime = (mOfDay: number) => {
      const h24 = Math.floor(mOfDay / 60) % 24;
      const m = Math.floor(mOfDay % 60);
      const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      return `${h12}:${m.toString().padStart(2, '0')}`;
    };

    const getBillboardColors = (item: ScheduleItem) => {
      const name = (item.name || '').toLowerCase();
      
      let bg = '#ffffff';
      let primaryText = '#0f172a'; // slate-900 (bold, dark, clean)
      let badgeColor = '#ec4899'; // pink-500

      if (name.includes('staff arrives')) {
        bg = '#fdf2f8'; // pink-50
        badgeColor = '#e11d48'; // deep pink
      } else if (name.includes('staff morning meeting') || name.includes('staff meeting')) {
        bg = '#faf5ff'; // purple-50
        badgeColor = '#db2777'; // magenta/pink
      } else if (name.includes('classroom teams')) {
        bg = '#fff1f2'; // rose-50
        badgeColor = '#e11d48'; // rose-600
      } else if (name.includes('students arrive')) {
        bg = '#ecfeff'; // cyan-50
        badgeColor = '#ff007f'; // deep pink/magenta
      } else if (name.includes('homeroom')) {
        bg = '#f0fdf4'; // green-50
        badgeColor = '#ff007f';
      } else if (name.includes('snack')) {
        bg = '#ecfeff'; // cyan-50
        badgeColor = '#ff007f';
      } else if (name.includes('period') || name.includes('class')) {
        bg = '#fff5f5'; // light rose-50
        badgeColor = '#ff007f';
      } else if (name.includes('lunch transition') || name.includes('ufw')) {
        bg = '#faf5ff'; // purple-50
        badgeColor = '#db2777';
      } else if (name.includes('lunch')) {
        bg = '#f8fafc'; // slate-50
        badgeColor = '#ff007f';
      } else if (name.includes('recess') || name.includes('glows grows') || name.includes('break')) {
        bg = '#f8fafc'; // slate-50
        badgeColor = '#64748b'; // slate-500
      } else {
        bg = '#ffffff';
        badgeColor = '#ec4899';
      }

      if (item.color) {
        bg = item.color;
      }
      if (item.textColor) {
        primaryText = item.textColor;
      }

      return { bg, primaryText, badgeColor };
    };

    return (
      <div id="locked-billboard-container" className="bg-white p-6 md:p-12 rounded-[2.5rem] shadow-sm border border-slate-100 max-w-4xl mx-auto select-all">
        {/* Billboard Header */}
        <div className="flex items-center justify-between mb-8 border-b border-rose-100 pb-5">
          <h1 className="text-3xl font-black text-slate-850 tracking-tight font-sans">Daily Schedule</h1>
          
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 bg-rose-50 text-rose-600 font-mono text-[9px] font-black rounded-lg border border-rose-100 flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-rose-500" /> VIEW ONLY
            </span>
            <button
              type="button"
              id="billboard-unlock-btn"
              onClick={onUnlock}
              className="px-5 py-2 md:px-6 md:py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold font-sans transition-all shadow-md hover:shadow-indigo-100 flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Unlock className="w-3.5 h-3.5" />
              Edit Schedule
            </button>
          </div>
        </div>

        {/* Clean Billboard layout matching spreadsheet mockup */}
        <div className="overflow-hidden border border-slate-100 rounded-3xl shadow-3xs bg-slate-50/20 p-1">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-sans">
              <tbody>
                {visibleItems.map((item, index) => {
                  const itemIndex = items.findIndex(itm => itm.id === item.id);
                  const scheduleTime = computedTimes[itemIndex] || { startStr: '', endStr: '', durationMinutes: 0, startMinutes: 480, endMinutes: 490 };
                  const { bg, primaryText, badgeColor } = getBillboardColors(item);

                  // 1. Time display - single or range format
                  let timeDisplay = '';
                  if (item.displaySingleTime) {
                    timeDisplay = formatBillboardTime(scheduleTime.startMinutes);
                  } else {
                    timeDisplay = `${formatBillboardTime(scheduleTime.startMinutes)} - ${formatBillboardTime(scheduleTime.endMinutes)}`;
                  }

                  // 2. Duration label
                  let durationDisplay = item.durationLabel || `${scheduleTime.durationMinutes} min`;

                  // 3. Size preset
                  let presetDisplay = item.sizeLabel;
                  if (!presetDisplay) {
                    const dur = scheduleTime.durationMinutes;
                    if (dur <= 5) presetDisplay = 'xxxs';
                    else if (dur <= 10) presetDisplay = 'xxs';
                    else if (dur <= 15) presetDisplay = 'xs';
                    else if (dur <= 25) presetDisplay = 's';
                    else if (dur <= 50) presetDisplay = 'm';
                    else presetDisplay = 'L';
                  }

                  // 4. Tag indicator
                  let tagDisplay = item.tag || '';

                  // 5. Line split subtitles
                  let subtitleLines: string[] = [];
                  if (item.subtitle) {
                    subtitleLines = item.subtitle.split('\n').filter(Boolean);
                  } else if (item.type === 'period' && item.subTimers && item.subTimers.length > 0) {
                    if (item.subTimers.length > 1) {
                      subtitleLines = item.subTimers.map(sub => sub.name);
                    }
                  }

                  return (
                    <tr 
                      key={item.id} 
                      style={{ backgroundColor: bg }}
                      className="border-b border-white hover:brightness-99 transition-all cursor-pointer"
                    >
                      {/* Segment Name & Stacked Details */}
                      <td className="py-5 px-6 align-middle border-r border-white/60 w-[38%]">
                        <div className="flex flex-col select-all">
                          <span 
                            style={{ color: primaryText }}
                            className="text-base font-extrabold tracking-tight font-sans text-slate-900"
                          >
                            {item.name || 'Passing break'}
                          </span>
                          {subtitleLines.map((line, idx) => (
                            <span 
                              key={idx} 
                              className="text-[11.5px] text-slate-400 font-medium font-sans leading-tight mt-0.5"
                            >
                              {line}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Time slot format */}
                      <td className="py-5 px-6 text-center align-middle border-r border-white/60 w-[22%] select-all">
                        <span 
                          style={{ color: badgeColor }}
                          className="font-extrabold text-[15px] md:text-base font-sans whitespace-nowrap"
                        >
                          {timeDisplay}
                        </span>
                      </td>

                      {/* Duration */}
                      <td className="py-5 px-6 text-center align-middle border-r border-white/60 w-[15%] select-all">
                        <span 
                          style={{ color: badgeColor }}
                          className="font-extrabold text-[15px] md:text-base font-sans whitespace-nowrap"
                        >
                          {durationDisplay}
                        </span>
                      </td>

                      {/* Size preset symbol */}
                      <td className="py-5 px-6 text-center align-middle border-r border-white/60 w-[12%] select-all">
                        <span 
                          style={{ color: badgeColor }}
                          className="font-extrabold text-[15px] md:text-base font-sans tracking-tight"
                        >
                          {presetDisplay}
                        </span>
                      </td>

                      {/* End status tag */}
                      <td className="py-5 px-6 text-center align-middle w-[13%] select-all">
                        <span 
                          style={{ color: badgeColor }}
                          className="font-extrabold text-[15px] md:text-base font-sans"
                        >
                          {tagDisplay}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Timers list exactly reproducing the mockup */}
        <div id="locked-billboard-timers" className="mt-8 p-8 bg-slate-50 border border-slate-100 rounded-[2rem] select-all">
          <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-4 font-sans">Timers I need</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs text-slate-600 font-bold font-sans">
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Arrivals</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">20 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Morning Meeting</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">10 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Snack</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">10 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Period</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">40 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Break 3 for free</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">3 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Break 5 min</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">5 min</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-100/80 shadow-3xs flex justify-between items-center hover:shadow-xs hover:border-slate-200 transition-all">
              <span>Glows Grows</span>
              <span className="font-sans text-indigo-600 font-black bg-indigo-50/60 px-2 py-0.5 rounded text-[10px]">1 hour</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
      
      {/* Table Header Controls */}
      <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold font-sans text-slate-900 tracking-tight flex items-center gap-2">
              Bell Schedule Spreadsheet
            </h2>
            {readOnly ? (
              <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 font-mono text-[9px] font-bold rounded-lg border border-emerald-110 flex items-center gap-1">
                <Check className="w-3 h-3 text-emerald-600" /> VISUAL DECLUTTER ACTIVE
              </span>
            ) : (
              <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 font-mono text-[9px] font-bold rounded-lg border border-indigo-110 flex items-center gap-1 animate-pulse">
                <SlidersHorizontal className="w-3 h-3 text-indigo-500" /> STANDARD VIEW (EDIT MODE)
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {readOnly 
              ? "Displaying current daily session segments in a sleek readable spreadsheet format." 
              : "Define daily session sequence, pass durations, and drag-and-drop custom sub-timers between period segments."}
          </p>
        </div>

        {/* Global base start trigger & Primary visual toggle */}
        <div className="flex flex-wrap items-center gap-3">
          {readOnly ? (
            <>
              <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-3xs font-sans">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-sans whitespace-nowrap">
                  Base Start:
                </span>
                <span className="font-mono text-xs font-black text-slate-750">
                  {baseStartTime}
                </span>
              </div>

              {/* Grid zoom scale controls mimicking kiosk zoom */}
              <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-3xs font-sans">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Zoom Scale:
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  {[1.0, 1.25, 1.5, 1.75, 2.0, 2.5].map((scale) => (
                    <button
                      key={`grid-zoom-btn-${scale}`}
                      type="button"
                      onClick={() => setLockedGridScale(scale)}
                      className={`px-2 py-1 rounded text-[10px] font-mono font-black transition-all cursor-pointer ${
                        lockedGridScale === scale
                          ? "bg-indigo-600 text-white"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                      title={`Scale spreadsheet to ${Math.round(scale * 100)}%`}
                    >
                      {scale === 1.0 ? "Norm" : `${Math.round(scale * 100)}%`}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <label htmlFor="base-start-input" className="text-xs font-bold text-slate-600 uppercase tracking-widest font-sans flex items-center gap-1.5 whitespace-nowrap">
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                Base Start:
              </label>
              <input
                id="base-start-input"
                type="time"
                value={baseStartTime}
                onChange={(e) => setBaseStartTime(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 font-bold bg-white"
              />
            </div>
          )}

          {/* Unified Visual Declutter / Standard View toggle button */}
          <button
            type="button"
            id="spreadsheet-view-toggle-btn"
            onClick={readOnly ? onUnlock : onSave}
            className={`px-4 py-2 rounded-xl text-xs font-bold tracking-tight transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95 ${
              readOnly 
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 shadow-emerald-50"
                : "bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 shadow-rose-50"
            }`}
            title={readOnly ? "Switch to Standard View" : "Enable Declutter focus mode"}
          >
            {readOnly ? (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                Standard View
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-red-600" />
                Visual Declutter
              </>
            )}
          </button>
        </div>
      </div>

      {/* Spreadsheet Layout Container */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse font-sans">
          <thead>
            <tr 
              style={readOnly ? { fontSize: `${11 * lockedGridScale}px` } : undefined}
              className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-400 uppercase tracking-wider"
            >
              {!readOnly && <th className="py-3 px-2 w-8 text-center bg-slate-100/30"></th>}
              <th className="py-3 px-4 w-12 text-center">Type</th>
              <th className="py-3 px-4 w-52">Period / Passing Label</th>
              <th className="py-3 px-4 w-44">Dynamic Slot Time</th>
              <th className="py-3 px-4">
                {readOnly ? "Sub-Timer Segment Sequence" : "Sub-Timer Segment Sequence (Drag to move, click row to add)"}
              </th>
              {!readOnly && <th className="py-3 px-4 w-28 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item, index) => {
              const scheduleTime = computedTimes[index] || { startStr: '', endStr: '', durationMinutes: 0 };
              const isPeriod = item.type === 'period';

              // Visual highlight for row placement during drag
              const isRowDraggingOver = dragOverRowIndex === index && draggingRowIndex !== null;
              const borderHighlightStyle = isRowDraggingOver
                ? index < draggingRowIndex
                  ? { 
                      borderTopWidth: '3px', 
                      borderTopStyle: 'solid' as const, 
                      borderTopColor: '#4f46e5' 
                    }
                  : { 
                      borderBottomWidth: '3px', 
                      borderBottomStyle: 'solid' as const, 
                      borderBottomColor: '#4f46e5' 
                    }
                : undefined;

              if (isPeriod) {
                const periodItem = item as Period;
                const isDraggingOver = isDraggingOverId === periodItem.id;
                const resolvedPeriod = resolvePeriodColors(periodItem.color, periodItem.textColor);

                return (
                  <tr 
                    id={`period-row-${periodItem.id}`}
                    key={periodItem.id} 
                    style={{
                      ...borderHighlightStyle,
                      ...(resolvedPeriod.bgStyle ? { 
                        backgroundColor: resolvedPeriod.bgStyle.backgroundColor + '12', 
                        borderTopColor: resolvedPeriod.borderStyle?.borderColor,
                        borderBottomColor: resolvedPeriod.borderStyle?.borderColor,
                        borderLeftColor: resolvedPeriod.borderStyle?.borderColor,
                        borderRightColor: resolvedPeriod.borderStyle?.borderColor
                      } : {}),
                      ...(readOnly ? {
                        height: '20vh',
                        minHeight: '140px',
                      } : {})
                    }}
                    className={`transition-all duration-150 ${readOnly ? 'align-middle' : ''} ${draggingRowIndex === index ? 'opacity-30 bg-slate-50' : ''} ${isDraggingOver ? 'bg-indigo-50/55' : 'hover:bg-slate-50/10'}`}
                    onDragOver={(e) => handleRowDragOver(e, index)}
                    onDrop={(e) => handleRowDrop(e, index)}
                  >
                    {/* ROW REARRANGE GRIPPER HANDLE */}
                    {!readOnly && (
                      <td className="py-5 px-2 text-center border-r border-slate-100 bg-slate-50/30">
                        {!periodItem.decluttered ? (
                          <div 
                            draggable
                            onDragStart={(e) => handleRowDragStart(e, index)}
                            onDragEnd={handleRowDragEnd}
                            className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 transition-colors p-1.5 flex justify-center"
                            title="Drag gripper up or down to rearrange this entire row"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 mx-auto text-slate-350 select-none font-sans text-[10px] font-bold flex items-center justify-center bg-slate-50 border rounded" title="Rearranging disabled in Declutter view">
                            Ø
                          </div>
                        )}
                      </td>
                    )}

                    {/* TYPE */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-5 px-4 text-center relative cell-settings-container align-middle"
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        <span 
                          style={{
                            ...(resolvedPeriod.bgStyle ? { 
                              backgroundColor: resolvedPeriod.bgStyle.backgroundColor + '30', 
                              color: resolvedPeriod.textStyle?.color || '#475569', 
                              borderColor: resolvedPeriod.borderStyle?.borderColor 
                            } : {}),
                            ...(readOnly ? {
                              fontSize: `${11 * lockedGridScale}px`,
                              padding: `${4 * lockedGridScale}px ${10 * lockedGridScale}px`,
                              height: 'auto',
                              width: 'auto'
                            } : {})
                          }}
                          className={`${readOnly ? 'font-mono font-black border rounded shadow-3xs uppercase block shrink-0' : 'inline-flex items-center justify-center font-mono font-bold text-[10px] w-8 h-6 bg-slate-100 border border-slate-200 rounded text-slate-600 shadow-3xs uppercase'}`}
                        >
                          P{items.filter((itm, i) => itm.type === 'period' && i <= index).length}
                        </span>
                        
                        {!readOnly && !periodItem.decluttered && (
                          <button
                            type="button"
                            onClick={() => setActiveCellMenu(activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'type' ? null : { itemId: periodItem.id, cellType: 'type' })}
                            className={`p-1 rounded-md text-slate-350 hover:text-slate-655 hover:bg-slate-100/85 transition-all cursor-pointer`}
                            title="Row Voice & Custom Style Menu"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Type Cell Settings Popover */}
                      {!readOnly && activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'type' && (
                        <div className="absolute left-4 top-13 mt-1.5 z-30 w-56 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150">
                          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span>Row Config</span>
                            <span className="text-[9px] text-indigo-500 font-mono font-bold">P{items.filter((itm, i) => itm.type === 'period' && i <= index).length}</span>
                          </h4>
                          
                          <div className="space-y-3">
                            {/* Voice Switch */}
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between">
                              <span className="text-[10px] font-bold text-slate-700 flex flex-col">
                                <span>Voice Guide</span>
                                <span className="font-normal text-[8.5px] text-slate-400 font-sans">Row wide speaker</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleRowVoice(periodItem.id, periodItem.voiceDisabled || false)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${!periodItem.voiceDisabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${!periodItem.voiceDisabled ? 'translate-x-4' : 'translate-x-0'}`}
                                />
                              </button>
                            </div>

                            {/* Billboard Visual Options */}
                            <div className="border-t border-slate-100 pt-2.5 space-y-2.5">
                              <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Locked Billboard View Options</span>
                              
                              <div className="space-y-1 font-sans">
                                <label className="text-[9px] font-heavy font-semibold text-slate-500 block">Row Subtitle (Newlines allowed)</label>
                                <textarea
                                  value={periodItem.subtitle || ''}
                                  onChange={(e) => {
                                    const updated = items.map(itm => 
                                      itm.id === periodItem.id ? { ...itm, subtitle: e.target.value } : itm
                                    );
                                    setItems(updated);
                                  }}
                                  rows={1}
                                  placeholder="e.g. staff student pairing"
                                  className="w-full text-[10px] px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 font-sans">
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">Dur Label</label>
                                  <input
                                    type="text"
                                    value={periodItem.durationLabel || ''}
                                    placeholder="e.g. bye"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === periodItem.id ? { ...itm, durationLabel: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">Size Pres</label>
                                  <input
                                    type="text"
                                    value={periodItem.sizeLabel || ''}
                                    placeholder="e.g. xxs, m, L"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === periodItem.id ? { ...itm, sizeLabel: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 font-sans">
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">End Tag</label>
                                  <input
                                    type="text"
                                    value={periodItem.tag || ''}
                                    placeholder="e.g. same"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === periodItem.id ? { ...itm, tag: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                                <div className="flex flex-col justify-end">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = items.map(itm => 
                                        itm.id === periodItem.id ? { ...itm, displaySingleTime: !periodItem.displaySingleTime } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className={`px-1 py-1 text-[9px] border rounded font-bold text-center mt-auto ${periodItem.displaySingleTime ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
                                  >
                                    {periodItem.displaySingleTime ? 'Single Start' : 'Range Time'}
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="text-[9.5px] text-slate-550 border-t border-slate-100 pt-2 flex flex-col gap-1.5">
                              <span className="font-bold text-slate-400 uppercase tracking-widest text-[8px]">Row Actions</span>
                              <button 
                                type="button" 
                                onClick={() => { onDuplicatePeriod(periodItem.id); setActiveCellMenu(null); }}
                                className="w-full text-left px-2 py-1 rounded hover:bg-slate-50 text-slate-700 font-semibold flex items-center gap-1.5 cursor-pointer"
                              >
                                <Copy className="w-3 h-3 text-slate-400" /> Duplicate Row
                              </button>
                              <button 
                                type="button" 
                                onClick={() => { onRemoveItem(periodItem.id); setActiveCellMenu(null); }}
                                className="w-full text-left px-2 py-1 rounded hover:bg-rose-50 text-rose-600 font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Delete Row
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </td>

                    {/* NAME */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-5 px-4 font-normal relative cell-settings-container align-middle"
                    >
                      {(readOnly || periodItem.decluttered) ? (
                        <div className="flex flex-col gap-1.5">
                          <span 
                            style={{
                              ...resolvedPeriod.textStyle,
                              fontSize: `${14 * (readOnly ? lockedGridScale : 1.15)}px`,
                            }} 
                            className="font-black text-slate-850 tracking-tight block"
                          >
                            {periodItem.name}
                          </span>
                          {!periodItem.decluttered && periodItem.voiceDisabled && (
                            <span 
                              style={{ fontSize: `${9 * (readOnly ? lockedGridScale : 1)}px` }}
                              className="inline-flex items-center gap-1 text-[9px] text-slate-400 font-mono"
                            >
                              <VolumeX style={{ width: `${11 * (readOnly ? lockedGridScale : 1)}px`, height: `${11 * (readOnly ? lockedGridScale : 1)}px` }} className="text-red-500" /> Voice Guides Muted
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <input
                              id={`input-period-name-${periodItem.id}`}
                              type="text"
                              value={periodItem.name}
                              style={resolvedPeriod.textStyle}
                              onChange={(e) => {
                                const updated = items.map(itm => 
                                  itm.id === periodItem.id ? { ...itm, name: e.target.value } : itm
                                );
                                setItems(updated);
                              }}
                              className="w-full px-2 py-1 hover:bg-slate-100/70 focus:bg-white border-b border-transparent hover:border-slate-200 focus:border-slate-400 rounded transition-all text-sm font-semibold text-slate-900 focus:outline-none"
                            />
                            
                            <button
                              type="button"
                              onClick={() => setActiveCellMenu(activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'name' ? null : { itemId: periodItem.id, cellType: 'name' })}
                              className="p-1 rounded-md text-slate-355 hover:text-slate-655 hover:bg-slate-100 transition-all cursor-pointer"
                              title="Vocal Label & Presets Menu"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Name Cell Settings Popover */}
                          {!readOnly && activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'name' && (
                            <div className="absolute left-4 top-13 mt-1.5 z-30 w-60 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                                <span>Vocal Label Settings</span>
                              </h4>
                              
                              <div className="space-y-3">
                                {/* Voice Toggle */}
                                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-slate-700 flex flex-col font-sans">
                                    <span>Speak Name AT start</span>
                                    <span className="font-normal text-[8.5px] text-slate-400">Vocalize period tag</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleRowVoice(periodItem.id, periodItem.voiceDisabled || false)}
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${!periodItem.voiceDisabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${!periodItem.voiceDisabled ? 'translate-x-4' : 'translate-x-0'}`}
                                    />
                                  </button>
                                </div>

                                {/* Presets Grid */}
                                <div className="space-y-1">
                                  <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Quick Label Presets</label>
                                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                                    {['Homeroom', 'Math Class', 'Science Lab', 'ELA Reading', 'Social Study', 'Study Hall', 'Exam Test', 'Lecture'].map(lbl => (
                                      <button
                                        key={lbl}
                                        type="button"
                                        onClick={() => renameItem(periodItem.id, lbl)}
                                        className="px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 text-left truncate text-slate-600 hover:font-bold transition-all border border-slate-100 cursor-pointer"
                                      >
                                        {lbl}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                          
                          {/* MICRO INLINE COLOR PICKERS & INLINE SAVED COLOR BAR */}
                          <div className="flex flex-col gap-1.5 mt-2 px-2">
                            {/* Background Custom picker + Palette inline */}
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium whitespace-nowrap">
                              <span className="w-5 font-bold">Bg:</span>
                              <input
                                type="color"
                                value={periodItem.color || "#ffffff"}
                                onChange={(e) => {
                                  const updated = items.map(itm => 
                                    itm.id === periodItem.id ? { ...itm, color: e.target.value } : itm
                                  );
                                  setItems(updated);
                                }}
                                className="w-4 h-4 rounded border border-slate-200 cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                                title="Choose Custom Background Color"
                              />
                              {periodItem.color && periodItem.color.startsWith('#') && !savedColors.includes(periodItem.color.toLowerCase()) && (
                                <button
                                  type="button"
                                  onClick={() => saveCustomColor(periodItem.color!)}
                                  className="text-[9px] bg-indigo-50 hover:bg-indigo-150 text-indigo-700 font-bold px-1 py-0.5 rounded transition-colors shrink-0"
                                  title="Save current custom background color to user palette"
                                >
                                  Save
                                </button>
                              )}
                              {/* Inline preview of top 5 saved colors */}
                              {savedColors.length > 0 && (
                                <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-100 overflow-visible py-1">
                                  {savedColors.slice(0, 5).map(sc => (
                                    <div key={`p-bg-sc-inline-${sc}-${periodItem.id}`} className="group relative shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = items.map(itm => 
                                            itm.id === periodItem.id ? { ...itm, color: sc } : itm
                                          );
                                          setItems(updated);
                                        }}
                                        className="w-3 h-3 rounded-full border border-slate-300 cursor-pointer block transition-transform hover:scale-110"
                                        style={{ backgroundColor: sc }}
                                        title={`Palette: Use color ${sc} for period background`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeSavedCustomColor(sc)}
                                        className="absolute -top-1.5 -right-1.5 hidden group-hover:flex bg-rose-500 hover:bg-rose-600 text-white rounded-full w-3 h-3 items-center justify-center text-[7px] font-black shadow-3xs cursor-pointer border border-white"
                                        title="Delete color from palette"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Text Custom picker + Palette inline */}
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium whitespace-nowrap">
                              <span className="w-5 font-bold">Txt:</span>
                              <input
                                type="color"
                                value={periodItem.textColor || "#0f172a"}
                                onChange={(e) => {
                                  const updated = items.map(itm => 
                                    itm.id === periodItem.id ? { ...itm, textColor: e.target.value } : itm
                                  );
                                  setItems(updated);
                                }}
                                className="w-4 h-4 rounded border border-slate-200 cursor-pointer overflow-hidden p-0 bg-transparent shrink-0"
                                title="Choose Custom Text Color"
                              />
                              {periodItem.textColor && periodItem.textColor.startsWith('#') && !savedColors.includes(periodItem.textColor.toLowerCase()) && (
                                <button
                                  type="button"
                                  onClick={() => saveCustomColor(periodItem.textColor!)}
                                  className="text-[9px] bg-indigo-50 hover:bg-indigo-150 text-indigo-700 font-bold px-1 py-0.5 rounded transition-colors shrink-0"
                                  title="Save current custom text color to user palette"
                                >
                                  Save
                                </button>
                              )}
                              {/* Inline preview of top 5 saved colors */}
                              {savedColors.length > 0 && (
                                <div className="flex items-center gap-1.5 pl-1.5 border-l border-slate-100 overflow-visible py-1">
                                  {savedColors.slice(0, 5).map(sc => (
                                    <div key={`p-txt-sc-inline-${sc}-${periodItem.id}`} className="group relative shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = items.map(itm => 
                                            itm.id === periodItem.id ? { ...itm, textColor: sc } : itm
                                          );
                                          setItems(updated);
                                        }}
                                        className="w-3 h-3 rounded-full border border-slate-300 cursor-pointer block transition-transform hover:scale-110"
                                        style={{ backgroundColor: sc }}
                                        title={`Palette: Use color ${sc} for period text`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeSavedCustomColor(sc)}
                                        className="absolute -top-1.5 -right-1.5 hidden group-hover:flex bg-rose-500 hover:bg-rose-600 text-white rounded-full w-3 h-3 items-center justify-center text-[7px] font-black shadow-3xs cursor-pointer border border-white"
                                        title="Delete color from palette"
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {(periodItem.color || periodItem.textColor) && (
                              <div className="pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updated = items.map(itm => 
                                      itm.id === periodItem.id ? { ...itm, color: undefined, textColor: undefined } : itm
                                    );
                                    setItems(updated);
                                  }}
                                  className="text-[9px] font-sans font-bold bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded transition-colors"
                                  title="Reset Custom Colors"
                                >
                                  Reset
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </td>

                    {/* TIME */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-5 px-4 font-sans relative cell-settings-container align-middle"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <div 
                            style={{
                              ...(resolvedPeriod.bgStyle ? { color: resolvedPeriod.textStyle?.color || '#1e293b', borderColor: resolvedPeriod.borderStyle?.borderColor, backgroundColor: resolvedPeriod.bgStyle.backgroundColor + '15' } : {}),
                              ...(readOnly ? {
                                fontSize: `${12 * lockedGridScale}px`,
                                padding: `${4 * lockedGridScale}px ${10 * lockedGridScale}px`,
                              } : {})
                            }}
                            className="font-mono text-xs text-slate-800 font-bold bg-slate-50 px-2 py-1 rounded inline-block border border-slate-200/50"
                          >
                            {scheduleTime.startStr} - {scheduleTime.endStr}
                          </div>
                          {!periodItem.decluttered && (
                            <div 
                              style={readOnly ? { fontSize: `${10 * lockedGridScale}px` } : undefined}
                              className="text-[10px] font-medium text-slate-400 mt-1.5 font-sans pl-1"
                            >
                              Total {scheduleTime.durationMinutes} mins
                            </div>
                          )}
                        </div>

                        {!readOnly && !periodItem.decluttered && (
                          <button
                            type="button"
                            onClick={() => setActiveCellMenu(activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'time' ? null : { itemId: periodItem.id, cellType: 'time' })}
                            className="p-1 rounded-md text-slate-305 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
                            title="Tweak Segment Duration Menu"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Time Cell Settings Popover */}
                      {!readOnly && activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'time' && (
                        <div className="absolute left-4 top-16 mt-1.5 z-30 w-56 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                          <h4 className="text-xs font-bold text-slate-705 text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span>Adjust Duration</span>
                          </h4>
                          
                          <div className="space-y-3 font-sans">
                            <p className="text-[10px] text-slate-405 text-slate-500 leading-tight">Add or remove minutes directly from the last segment block inside this Period:</p>
                            
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => shiftPeriodSubtimers(periodItem.id, 5)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 hover:font-bold text-emerald-700 text-xs font-medium border border-emerald-100 transition-all flex items-center justify-center gap-1 cursor-pointer"
                              >
                                +5 Mins
                              </button>
                              <button
                                type="button"
                                onClick={() => shiftPeriodSubtimers(periodItem.id, -5)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 hover:font-bold text-rose-700 text-xs font-medium border border-rose-100 transition-all flex items-center justify-center gap-1 cursor-pointer"
                              >
                                -5 Mins
                              </button>
                              <button
                                type="button"
                                onClick={() => shiftPeriodSubtimers(periodItem.id, 1)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-105 text-slate-700 text-xs font-medium border border-slate-200 transition-all flex items-center justify-center gap-1 cursor-pointer"
                              >
                                +1 Min
                              </button>
                              <button
                                type="button"
                                onClick={() => shiftPeriodSubtimers(periodItem.id, -1)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-105 text-slate-700 text-xs font-medium border border-slate-200 transition-all flex items-center justify-center gap-1 cursor-pointer"
                              >
                                -1 Min
                              </button>
                            </div>

                            <div className="text-[8.5px] text-slate-400 pt-1.5 border-t border-slate-100">
                              Starts at <strong>{scheduleTime.startStr}</strong> and ends at <strong>{scheduleTime.endStr}</strong>.
                            </div>
                          </div>
                        </div>
                      )}
                    </td>

                    {/* SUB TIMERS */}
                    <td 
                      id={`drop-zone-${periodItem.id}`}
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className={`py-5 px-4 transition-all relative cell-settings-container align-middle ${!readOnly && isDraggingOver ? 'ring-2 ring-indigo-500/10 rounded-xl' : ''}`}
                      onDragOver={(e) => {
                        if (readOnly || draggingRowIndex !== null) return; // avoid sub-timer drop while dragging entire rows
                        handleDragOver(e, periodItem.id);
                      }}
                      onDragLeave={readOnly ? undefined : handleDragLeave}
                      onDrop={(e) => {
                        if (readOnly || draggingRowIndex !== null) return;
                        handleDrop(e, periodItem.id);
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Sub timer chips */}
                        {periodItem.subTimers.map((sub, sIdx) => {
                          const resolvedSub = resolveSubTimerColors(sub.color, sub.textColor);
                          return (
                            <div
                              id={`subtimer-chip-${sub.id}`}
                              key={sub.id}
                              draggable={!readOnly}
                              onDragStart={(e) => {
                                if (readOnly) return;
                                handleDragStart(e, sub.id, periodItem.id);
                              }}
                              style={{
                                ...resolvedSub.bgStyle,
                                ...(readOnly ? {
                                  fontSize: `${11 * lockedGridScale}px`,
                                  padding: `${4 * lockedGridScale}px ${10 * lockedGridScale}px`,
                                  borderRadius: `${6 * lockedGridScale}px`
                                } : {})
                              }}
                              className={`group inline-flex items-center gap-1.5 ${(readOnly || periodItem.decluttered) ? 'px-3 py-1.5' : 'pl-2.5 pr-1.5 py-1.5'} rounded-lg border text-xs font-semibold ${resolvedSub.bgClass} ${resolvedSub.textClass} ${resolvedSub.borderClass} hover:shadow-xs transition-transform active:scale-95 duration-100`}
                            >
                              {!readOnly && !periodItem.decluttered && (
                                <span className="cursor-grab active:cursor-grabbing text-slate-400 group-hover:text-slate-600 transition-colors">
                                  <GripVertical className="w-3 h-3" />
                                </span>
                              )}
                              
                              <button
                                id={`btn-edit-subtimer-${sub.id}`}
                                type="button"
                                onClick={() => onSubTimerClick(sub, (readOnly || periodItem.decluttered) ? 'view' : 'edit')}
                                style={{
                                  ...resolvedSub.textStyle,
                                  ...((readOnly || periodItem.decluttered) ? { fontSize: `${11 * lockedGridScale}px` } : {})
                                }}
                                className="font-sans hover:underline truncate max-w-[140px] text-left cursor-pointer font-bold"
                              >
                                {sub.name}
                              </button>

                              <span 
                                style={{
                                  ...(resolvedSub.isCustom ? { backgroundColor: 'rgba(255,255,255,0.85)', color: resolvedSub.textStyle?.color } : {}),
                                  ...((readOnly || periodItem.decluttered) ? { fontSize: `${9 * lockedGridScale}px`, padding: `${2 * lockedGridScale}px ${4 * lockedGridScale}px` } : {})
                                }}
                                className="font-mono text-[10px] bg-white/70 px-1 py-0.5 rounded ml-0.5 whitespace-nowrap"
                              >
                                {sub.duration}m
                              </span>

                              {sub.voiceDisabled && (
                                <span className="p-0.5" title="Voice instructions muted for this section pointer-events-none">
                                  <VolumeX className="w-3 h-3 text-red-500 opacity-80" />
                                </span>
                              )}

                              {/* Action buttons inside sub-timer tag */}
                              {!readOnly && !periodItem.decluttered && (
                                <div 
                                  style={resolvedSub.isCustom ? { borderColor: `${resolvedSub.fill}30` } : undefined}
                                  className="flex items-center gap-0.5 ml-1 border-l border-current/20 pl-1"
                                >
                                  <button
                                    id={`btn-dup-subtimer-${sub.id}`}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDuplicateSubTimer(periodItem.id, sub);
                                    }}
                                    title="Duplicate Sub-Timer"
                                    className="p-0.5 hover:bg-white/90 rounded text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    id={`btn-del-subtimer-${sub.id}`}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRemoveSubTimer(periodItem.id, sub.id);
                                    }}
                                    title="Delete Sub-Timer"
                                    className="p-0.5 hover:bg-white/90 rounded text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Add sub timer quick launcher */}
                        {!readOnly && !periodItem.decluttered && (
                          <>
                            <button
                              id={`btn-add-subtimer-${periodItem.id}`}
                              onClick={() => onAddSubTimer(periodItem.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-900 border border-slate-200/85 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Section
                            </button>

                            <button
                              type="button"
                              onClick={() => setActiveCellMenu(activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'subtimers' ? null : { itemId: periodItem.id, cellType: 'subtimers' })}
                              className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-105 transition-all cursor-pointer border border-dashed border-slate-250`}
                              title="Segment Actions Menu"
                            >
                              <Settings className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Subtimers Cell Settings Popover */}
                      {!readOnly && activeCellMenu?.itemId === periodItem.id && activeCellMenu?.cellType === 'subtimers' && (
                        <div className="absolute right-4 top-16 mt-1.5 z-35 w-64 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span>Subsegments Actions</span>
                          </h4>
                          
                          <div className="space-y-3">
                            {/* Voice guides logic */}
                            <div className="bg-slate-50 p-2 border border-slate-100 rounded-lg space-y-1">
                              <span className="text-[10px] font-bold text-slate-700 block">Voice guides for Period sections</span>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleAllSubtimerVoices(periodItem.id, true)}
                                  className="flex-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold border border-emerald-100 shrink-0 text-center cursor-pointer"
                                >
                                  Enable All
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleAllSubtimerVoices(periodItem.id, false)}
                                  className="flex-1 px-2 py-1 bg-rose-50 hover:bg-rose-105 text-rose-700 rounded text-[10px] font-bold border border-rose-100 shrink-0 text-center cursor-pointer"
                                >
                                  Mute All
                                </button>
                              </div>
                            </div>

                            {/* Extra helpful actions */}
                            <button
                              type="button"
                              onClick={() => { equalizeSubTimers(periodItem.id); setActiveCellMenu(null); }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-705 text-slate-705 text-slate-700 text-xs font-semibold flex items-center gap-1.5 border border-slate-100 cursor-pointer"
                            >
                              <Sliders className="w-3.5 h-3.5 text-slate-400" />
                              Equalize Sub-Durations
                            </button>

                            <button
                              type="button"
                              onClick={() => { scrambleSubTimerColors(periodItem.id); setActiveCellMenu(null); }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-slate-705 text-slate-705 text-slate-705 text-slate-700 text-xs font-semibold flex items-center gap-1.5 border border-slate-100 cursor-pointer"
                            >
                              <Palette className="w-3.5 h-3.5 text-slate-400" />
                              Rainbow Scramble Colors
                            </button>
                            
                            <button
                              type="button"
                              onClick={() => { onAddSubTimer(periodItem.id); setActiveCellMenu(null); }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold flex items-center gap-1.5 justify-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add New Section
                            </button>
                          </div>
                        </div>
                      )}
                    </td>
                    {/* ACTIONS */}
                    {!readOnly && (
                      <td className="py-5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* DECLUTTER TOGGLE BUTTON */}
                          <button
                            type="button"
                            onClick={() => toggleItemDeclutter(periodItem.id)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer active:scale-95 ${
                              periodItem.decluttered 
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100' 
                                : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
                            }`}
                            title={periodItem.decluttered ? "Undeclutter row (show editor tools)" : "Declutter row (hide edit menu & reduce text)"}
                          >
                            {periodItem.decluttered ? (
                              <Eye className="w-4 h-4 text-emerald-600 animate-fadeIn" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-slate-400" />
                            )}
                          </button>

                          {!periodItem.decluttered && (
                            <>
                              <button
                                id={`btn-dup-period-${periodItem.id}`}
                                onClick={() => onDuplicatePeriod(periodItem.id)}
                                title="Duplicate Period"
                                className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-slate-955 rounded-lg transition-colors cursor-pointer"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                id={`btn-del-period-${periodItem.id}`}
                                onClick={() => onRemoveItem(periodItem.id)}
                                title="Delete Period"
                                className="p-1.5 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              } else {
                const transItem = item as Transition;
                
                return (
                  <tr 
                    id={`transition-row-${transItem.id}`} 
                    key={transItem.id} 
                    style={{
                      ...borderHighlightStyle,
                      ...(readOnly ? {
                        height: '20vh',
                        minHeight: '140px',
                      } : {})
                    }}
                    className={`bg-slate-50/15 hover:bg-slate-50/40 transition-all ${readOnly ? 'align-middle' : ''} ${draggingRowIndex === index ? 'opacity-30 bg-slate-50' : ''}`}
                    onDragOver={(e) => {
                      if (readOnly) return;
                      handleRowDragOver(e, index);
                    }}
                    onDrop={(e) => {
                      if (readOnly) return;
                      handleRowDrop(e, index);
                    }}
                  >
                    {/* ROW REARRANGE GRIPPER HANDLE */}
                    {!readOnly && (
                      <td className="py-3 px-2 text-center border-r border-slate-100 bg-slate-50/30">
                        {!transItem.decluttered ? (
                          <div 
                            draggable
                            onDragStart={(e) => handleRowDragStart(e, index)}
                            onDragEnd={handleRowDragEnd}
                            className="cursor-grab active:cursor-grabbing text-slate-355 hover:text-slate-600 transition-colors p-1.5 flex justify-center"
                            title="Drag gripper up or down to rearrange this entire row"
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 mx-auto text-slate-350 select-none font-sans text-[10px] font-bold flex items-center justify-center bg-slate-50 border rounded" title="Rearranging disabled in Declutter view">
                            Ø
                          </div>
                        )}
                      </td>
                    )}

                    {/* TYPE */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-3 px-4 text-center relative cell-settings-container align-middle"
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        <span 
                          style={readOnly ? {
                            fontSize: `${11 * lockedGridScale}px`,
                            padding: `${4 * lockedGridScale}px ${10 * lockedGridScale}px`,
                          } : undefined}
                          className="inline-flex items-center justify-center font-bold text-[8px] tracking-wider px-1 py-0.5 bg-amber-50 border border-amber-200 text-amber-800 rounded uppercase whitespace-nowrap"
                        >
                          TRANS
                        </span>
                        
                        {!readOnly && !transItem.decluttered && (
                          <button
                            type="button"
                            onClick={() => setActiveCellMenu(activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'type' ? null : { itemId: transItem.id, cellType: 'type' })}
                            className={`p-1 rounded text-slate-350 hover:text-slate-655 hover:bg-slate-100 transition-all cursor-pointer`}
                            title="Transition Voice and Row Actions"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Transition Type Cell Popover */}
                      {!readOnly && activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'type' && (
                        <div className="absolute left-4 top-9 mt-1 z-30 w-52 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150">
                          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span>Row Configuration</span>
                          </h4>
                          
                          <div className="space-y-3 font-sans">
                            {/* Voice Switch */}
                            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between font-sans">
                              <span className="text-[10px] font-bold text-slate-705 text-slate-700 flex flex-col font-sans">
                                <span>Voice Guide</span>
                                <span className="font-normal text-[8.5px] text-slate-400 font-sans">Speaker announcements</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleRowVoice(transItem.id, transItem.voiceDisabled || false)}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${!transItem.voiceDisabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${!transItem.voiceDisabled ? 'translate-x-4' : 'translate-x-0'}`}
                                />
                              </button>
                            </div>

                            {/* Billboard Visual Options */}
                            <div className="border-t border-slate-100 pt-2.5 space-y-2.5">
                              <span className="text-[9.5px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Locked Billboard View Options</span>
                              
                              <div className="space-y-1 font-sans">
                                <label className="text-[9px] font-semibold text-slate-500 block">Row Subtitle (Newlines allowed)</label>
                                <textarea
                                  value={transItem.subtitle || ''}
                                  onChange={(e) => {
                                    const updated = items.map(itm => 
                                      itm.id === transItem.id ? { ...itm, subtitle: e.target.value } : itm
                                    );
                                    setItems(updated);
                                  }}
                                  rows={1}
                                  placeholder="e.g. staff student pairing"
                                  className="w-full text-[10px] px-2 py-1 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 font-sans">
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">Dur Label</label>
                                  <input
                                    type="text"
                                    value={transItem.durationLabel || ''}
                                    placeholder="e.g. bye"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === transItem.id ? { ...itm, durationLabel: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">Size Pres</label>
                                  <input
                                    type="text"
                                    value={transItem.sizeLabel || ''}
                                    placeholder="e.g. m"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === transItem.id ? { ...itm, sizeLabel: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 font-sans">
                                <div>
                                  <label className="text-[8.5px] font-semibold text-slate-500 block">End Tag</label>
                                  <input
                                    type="text"
                                    value={transItem.tag || ''}
                                    placeholder="e.g. same"
                                    onChange={(e) => {
                                      const updated = items.map(itm => 
                                        itm.id === transItem.id ? { ...itm, tag: e.target.value } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className="w-full text-[10px] px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:bg-white text-slate-800"
                                  />
                                </div>
                                <div className="flex flex-col justify-end">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = items.map(itm => 
                                        itm.id === transItem.id ? { ...itm, displaySingleTime: !transItem.displaySingleTime } : itm
                                      );
                                      setItems(updated);
                                    }}
                                    className={`px-1 py-1 text-[9px] border rounded font-bold text-center mt-auto ${transItem.displaySingleTime ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}
                                  >
                                    {transItem.displaySingleTime ? 'Single Start' : 'Range Time'}
                                  </button>
                                </div>
                              </div>
                            </div>

                            <div className="text-[9px] text-slate-400 border-t border-slate-100 pt-2 flex flex-col gap-1 font-sans">
                              <span className="font-bold uppercase tracking-widest text-[8px]">Row Actions</span>
                              <button 
                                type="button" 
                                onClick={() => { onRemoveItem(transItem.id); setActiveCellMenu(null); }}
                                className="w-full text-left px-2 py-1.5 rounded hover:bg-rose-50 text-rose-500 font-bold flex items-center gap-1.5 cursor-pointer font-sans"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete Transition
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </td>

                    {/* NAME */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-3 px-4 font-normal relative cell-settings-container align-middle"
                    >
                      {(readOnly || transItem.decluttered) ? (
                        <div className="flex flex-col gap-1.5">
                          <span 
                            style={{
                              fontSize: `${14 * (readOnly ? lockedGridScale : 1.15)}px`,
                            }}
                            className="font-black text-slate-850 tracking-tight block"
                          >
                            {transItem.name || 'Passing break'}
                          </span>
                          {!transItem.decluttered && transItem.voiceDisabled && (
                            <span 
                              style={{ fontSize: `${9 * (readOnly ? lockedGridScale : 1)}px` }}
                              className="inline-flex items-center gap-1 text-[9px] text-slate-400 font-mono"
                            >
                              <VolumeX style={{ width: `${11 * (readOnly ? lockedGridScale : 1)}px`, height: `${11 * (readOnly ? lockedGridScale : 1)}px` }} className="text-red-500" /> Voice Guides Muted
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5">
                            <input
                              id={`input-transition-name-${transItem.id}`}
                              type="text"
                              placeholder="Passing Time"
                              value={transItem.name || ''}
                              onChange={(e) => {
                                const updated = items.map(itm => 
                                  itm.id === transItem.id ? { ...itm, name: e.target.value } : itm
                                );
                                setItems(updated);
                              }}
                              className="w-full px-2 py-0.5 bg-transparent hover:bg-slate-100/50 focus:bg-white border-b border-transparent hover:border-slate-200 focus:border-slate-400 rounded transition-all text-xs font-medium text-slate-600 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setActiveCellMenu(activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'name' ? null : { itemId: transItem.id, cellType: 'name' })}
                              className="p-1 rounded text-slate-355 hover:text-slate-655 hover:bg-slate-100 transition-all cursor-pointer"
                              title="Transition Name & Presets"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Transition Name Popover */}
                          {!readOnly && activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'name' && (
                            <div className="absolute left-4 top-9 mt-1 z-30 w-52 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                                <span>Vocal Transition Name</span>
                              </h4>
                              
                              <div className="space-y-3">
                                {/* Voice Switch */}
                                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-center justify-between font-sans">
                                  <span className="text-[10px] font-bold text-slate-700 flex flex-col">
                                    <span>Announce Name</span>
                                    <span className="font-normal text-[8.5px] text-slate-400">Speak on gap entry</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleRowVoice(transItem.id, transItem.voiceDisabled || false)}
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${!transItem.voiceDisabled ? 'bg-emerald-500' : 'bg-slate-200'}`}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${!transItem.voiceDisabled ? 'translate-x-4' : 'translate-x-0'}`}
                                    />
                                  </button>
                                </div>

                                {/* Preset Buttons */}
                                <div className="space-y-1">
                                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Presets</span>
                                  <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                                    {['Passing Break', 'Passing Time', 'Lunch Transition', 'Recess Break', 'Locker Segment', 'Class Shift'].map(lbl => (
                                      <button
                                        key={lbl}
                                        type="button"
                                        onClick={() => renameItem(transItem.id, lbl)}
                                        className="px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-100 text-left truncate text-slate-600 font-semibold cursor-pointer"
                                      >
                                        {lbl}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </td>

                    {/* TIME */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-3 px-4 relative cell-settings-container align-middle"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <div 
                            style={{
                              ...(readOnly ? {
                                fontSize: `${12 * lockedGridScale}px`,
                                padding: `${4 * lockedGridScale}px ${10 * lockedGridScale}px`,
                              } : {})
                            }}
                            className="font-mono text-xs text-slate-800 font-bold bg-slate-50 px-2 py-1 rounded inline-block border border-slate-200/50"
                          >
                            {scheduleTime.startStr} - {scheduleTime.endStr}
                          </div>
                          {!transItem.decluttered && (
                            <div 
                              style={readOnly ? { fontSize: `${10 * lockedGridScale}px` } : undefined}
                              className="text-[10px] font-medium text-slate-400 mt-1.5 font-sans pl-1"
                            >
                              Total {transItem.duration} mins
                            </div>
                          )}
                        </div>
                        
                        {!readOnly && !transItem.decluttered && (
                          <button
                            type="button"
                            onClick={() => setActiveCellMenu(activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'time' ? null : { itemId: transItem.id, cellType: 'time' })}
                            className="p-1 rounded text-slate-355 hover:text-slate-655 hover:bg-slate-100 transition-all cursor-pointer"
                            title="Tweak transition time limits"
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Transition Time Settings Popover */}
                      {!readOnly && activeCellMenu?.itemId === transItem.id && activeCellMenu?.cellType === 'time' && (
                        <div className="absolute left-4 top-9 mt-1 z-30 w-56 bg-white rounded-xl shadow-lg border border-slate-200 p-3.5 text-left animate-in fade-in slide-in-from-top-1 duration-150 font-sans">
                          <h4 className="text-xs font-bold text-slate-705 text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span>Adjust Transition Length</span>
                          </h4>
                          
                          <div className="space-y-3 font-sans">
                            <p className="text-[10px] text-slate-400 leading-tight">Quick buttons to shift the length of this passing gap segment:</p>
                            
                            <div className="grid grid-cols-2 gap-1.5 font-sans">
                              <button
                                type="button"
                                onClick={() => tweakTransitionDuration(transItem.id, 5)}
                                className="px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 hover:font-bold text-emerald-700 rounded text-[10.5px] font-bold border border-emerald-100 cursor-pointer"
                              >
                                +5 Mins
                              </button>
                              <button
                                type="button"
                                onClick={() => tweakTransitionDuration(transItem.id, -5)}
                                className="px-2 py-1.5 bg-rose-50 hover:bg-rose-150 hover:font-bold text-rose-700 rounded text-[10.5px] font-bold border border-rose-100 cursor-pointer"
                              >
                                -5 Mins
                              </button>
                              <button
                                type="button"
                                onClick={() => tweakTransitionDuration(transItem.id, 1)}
                                className="px-2 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded text-[10.5px] font-bold border border-slate-250 cursor-pointer"
                              >
                                +1 Min
                              </button>
                              <button
                                type="button"
                                onClick={() => tweakTransitionDuration(transItem.id, -1)}
                                className="px-2 py-1.5 bg-slate-50 hover:bg-slate-105 text-slate-700 rounded text-[10.5px] font-bold border border-slate-250 cursor-pointer"
                              >
                                -1 Min
                              </button>
                            </div>

                            <p className="text-[9px] text-slate-400 border-t border-slate-100 pt-1.5">
                              This passing block lasts for <strong>{transItem.duration}</strong> minutes.
                            </p>
                          </div>
                        </div>
                      )}
                    </td>

                    {/* TRANSITION TIME */}
                    <td 
                      style={readOnly ? { padding: `${1.2 * lockedGridScale}rem 1rem` } : undefined}
                      className="py-3 px-4 align-middle"
                      colSpan={1}
                    >
                      <div className="flex items-center gap-2">
                        <span 
                          style={readOnly ? { fontSize: `${11 * lockedGridScale}px` } : undefined}
                          className="text-xs font-bold text-slate-400 uppercase tracking-wide whitespace-nowrap"
                        >
                          Transition Gap:
                        </span>
                        {(readOnly || transItem.decluttered) ? (
                          <span 
                            style={{
                              fontSize: `${11 * (readOnly ? lockedGridScale : 1.1)}px`,
                              padding: `${4 * (readOnly ? lockedGridScale : 1)}px ${10 * (readOnly ? lockedGridScale : 1)}px`,
                            }}
                            className="font-mono text-xs font-bold text-slate-700 bg-slate-100/80 rounded inline-block border border-slate-200/50 px-2 py-1"
                          >
                            {transItem.duration} mins
                          </span>
                        ) : (
                          <div className="relative inline-block w-20">
                            <input
                              id={`input-transition-duration-${transItem.id}`}
                              type="number"
                              min="0.5"
                              step="any"
                              value={transItem.duration}
                              onChange={(e) => {
                                const value = parseFloat(e.target.value) || 0;
                                const updated = items.map(itm => 
                                  itm.id === transItem.id ? { ...itm, duration: Math.max(0.1, value) } : itm
                                );
                                setItems(updated);
                              }}
                              className="w-full px-2 py-1 pr-6 border border-slate-200 rounded-lg font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-400 text-slate-800 font-bold bg-white"
                            />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-400 uppercase pointer-events-none">
                              m
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* ACTIONS */}
                    {!readOnly && (
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* DECLUTTER TOGGLE BUTTON */}
                          <button
                            type="button"
                            onClick={() => toggleItemDeclutter(transItem.id)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer active:scale-95 ${
                              transItem.decluttered 
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-100 hover:bg-emerald-100' 
                                : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
                            }`}
                            title={transItem.decluttered ? "Undeclutter transition (show editor tools)" : "Declutter transition (hide edit menu & reduce text)"}
                          >
                            {transItem.decluttered ? (
                              <Eye className="w-4 h-4 text-emerald-600 animate-fadeIn" />
                            ) : (
                              <EyeOff className="w-4 h-4 text-slate-400" />
                            )}
                          </button>

                          {!transItem.decluttered && (
                            <button
                              id={`btn-del-transition-${transItem.id}`}
                              onClick={() => onRemoveItem(transItem.id)}
                              title="Delete Transition"
                              className="p-1.5 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              }
            })}

            {items.length === 0 && (
              <tr>
                <td colSpan={readOnly ? 4 : 6} className="py-12 text-center text-slate-400 text-sm italic">
                  No periods or transitions created yet. Click "+ Add Period" to populate.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Grid Bottom Controls */}
      <div className="p-6 bg-slate-50/45 border-t border-slate-100 flex flex-wrap gap-3 items-center justify-between">
        {!readOnly ? (
          <div className="flex items-center gap-3">
            <button
              id="btn-add-period-global"
              onClick={handleAddPeriod}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <PlusCircle className="w-4 h-4" />
              Add Period Row
            </button>
            
            <button
              id="btn-add-transition-global"
              onClick={handleAddTransition}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
            >
              <ArrowDown className="w-4 h-4 text-slate-400" />
              Add Transition Gap
            </button>
          </div>
        ) : (
          <div className="text-[11px] text-emerald-600 font-bold font-sans uppercase tracking-[0.08em] flex items-center gap-1.5 animate-fadeIn">
            <Check className="w-3.5 h-3.5 text-emerald-500" /> Spreadsheet View Active (Decluttered)
          </div>
        )}

        <span className="text-slate-400 text-[11px] font-medium font-mono">
          Items count: {items.length} (Periods: {items.filter(i => i.type === 'period').length})
        </span>
      </div>

    </div>
  );
}
