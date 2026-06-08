import React from 'react';
import { 
  Bell, Play, Pause, Lock, Unlock, RefreshCw, Sparkles, 
  HelpCircle, Clock, Volume2, Save, ArrowRight, BookOpen, Info, Share2,
  Pencil, Check, X, SlidersHorizontal, Zap
} from 'lucide-react';
import { ScheduleItem, Period, Transition, SubTimer, CustomLogo } from './types';
import SpreadsheetView from './components/SpreadsheetView';
import ActiveTimerView from './components/ActiveTimerView';
import SubTimerModal from './components/SubTimerModal';
import { playBellChime, playSubtimerChime, playTransitionChime } from './components/SoundEffects';

// Dual-directional Base64 encoding/decoding for sharing schedules (fully maps to TeeTime)
function encodeShareData(data: any): string {
  try {
    const jsonStr = JSON.stringify(data);
    const base64Str = btoa(encodeURIComponent(jsonStr).replace(/%([0-9A-F]{2})/g, (_, p1) => {
      return String.fromCharCode(parseInt(p1, 16));
    }));
    return base64Str;
  } catch (err) {
    console.error("Failed to encode share string:", err);
    return "";
  }
}

function decodeShareData(base64Str: string): any {
  try {
    let normalized = base64Str.replace(/-/g, '+').replace(/_/g, '/');
    while (normalized.length % 4) {
      normalized += '=';
    }
    const decodedBin = atob(normalized);
    const jsonStr = decodeURIComponent(decodedBin.split('').map((c) => {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonStr);
  } catch (err) {
    console.error("Failed to decode share string:", err);
    try {
      return JSON.parse(atob(base64Str));
    } catch {
      return null;
    }
  }
}

// Converts a TeeTime group-timer structure to our internal School Periods and SubTimers
function importFromTeeTime(decodedData: any): ScheduleItem[] {
  if (!Array.isArray(decodedData)) {
    // If it's a single object wrap it in array
    if (decodedData && typeof decodedData === 'object') {
      decodedData = [decodedData];
    } else {
      return [];
    }
  }

  const isTeeTimeFormat = decodedData.some((item: any) => item && (item.timers || item.tasks));

  if (isTeeTimeFormat) {
    const parsedItems: ScheduleItem[] = [];
    decodedData.forEach((group: any, groupIndex: number) => {
      const groupName = group.name || "TeeTime List";
      const groupDesc = group.description || "";
      const groupTimers = group.timers || [];

      groupTimers.forEach((timer: any, timerIndex: number) => {
        const timerName = timer.name || "Schedule Timer";
        const tasks = timer.tasks || [];

        const periodItem: Period = {
          id: timer.id || `p_${Date.now()}_g${groupIndex}_t${timerIndex}`,
          type: 'period',
          name: `${groupName} - ${timerName}`,
          subTimers: tasks.map((task: any, taskIdx: number) => ({
            id: task.id || `s_${Date.now()}_g${groupIndex}_t${timerIndex}_s${taskIdx}`,
            name: task.name || "Task Item",
            // Convert seconds to minutes (TeeTime uses seconds, e.g. 300 secs = 5 mins)
            duration: typeof task.duration === 'number' ? Math.round((task.duration / 60) * 10) / 10 : 5,
            color: task.color || '#4f46e5',
            description: task.pronunciation || groupDesc || 'Imported classroom rotation activity',
          })),
        };

        parsedItems.push(periodItem);

        // Append a 1-minute Transition Gap in between timers if there's more blocks
        if (timerIndex < groupTimers.length - 1 || groupIndex < decodedData.length - 1) {
          parsedItems.push({
            id: `t_gap_${Date.now()}_g${groupIndex}_t${timerIndex}`,
            type: 'transition',
            name: `Passing Gap`,
            duration: 1,
          });
        }
      });
    });
    return parsedItems;
  }

  // Fallback to our internal native structure if it matched nicely
  return decodedData;
}

// Converts internal items back to the compliant TeeTime shareable layout
function exportToTeeTime(scheduleItems: ScheduleItem[]): any {
  const periodsOnly = scheduleItems.filter(itm => itm.type === 'period') as Period[];
  
  return [
    {
      id: `group_${Date.now()}`,
      name: "SHARED TIMER LIST",
      description: "Compatible with TeeTime & Bell Schedule",
      timers: periodsOnly.map(period => ({
        id: period.id,
        name: period.name,
        tasks: period.subTimers.map(sub => ({
          id: sub.id,
          name: sub.name,
          pronunciation: sub.description || "",
          // Convert minutes back to seconds for TeeTime compatibility
          duration: Math.round(sub.duration * 60),
          color: sub.color && sub.color.startsWith('#') ? sub.color : '#4f46e5',
          alarmType: "auto-tts"
        })),
        startAnnouncementType: "task-name",
        speechRate: 0.7,
        pronunciation: ""
      }))
    }
  ];
}

// Default mock template representing typical pristine daily school bell periods
const DEFAULT_ITEMS: ScheduleItem[] = [
  {
    id: 'staff_arr',
    type: 'period',
    name: 'Staff arrives',
    subTimers: [{ id: 'sa1', name: 'Preparation', duration: 10, color: 'pink', description: 'Staff arrives and prepares classrooms.' }],
    displaySingleTime: true,
    sizeLabel: 'xxs'
  },
  {
    id: 'staff_mtg',
    type: 'period',
    name: 'Staff Morning Meeting',
    subTimers: [{ id: 'sm1', name: 'Briefing', duration: 20, color: 'purple', description: 'Morning touchpoint briefing.' }],
    displaySingleTime: true,
    sizeLabel: 's'
  },
  {
    id: 'classroom_teams',
    type: 'period',
    name: 'Classroom Teams Meeting',
    subtitle: "differentiation/plan\nstaff student pairing",
    subTimers: [
      { id: 'ct1', name: 'differentiation/plan', duration: 7, color: 'rose', description: 'Diff and prep planning.' },
      { id: 'ct2', name: 'staff student pairing', duration: 8, color: 'rose', description: 'Pairing setup.' }
    ],
    displaySingleTime: true,
    sizeLabel: 'xs'
  },
  {
    id: 'stud_arr',
    type: 'period',
    name: 'Students arrive',
    subTimers: [{ id: 'st1', name: 'Arrival', duration: 20, color: 'cyan', description: 'Greeting students.' }],
    displaySingleTime: true,
    tag: 'yes',
    sizeLabel: 's'
  },
  {
    id: 'homeroom_mtg',
    type: 'period',
    name: 'Homeroom Morning Meeting',
    subTimers: [{ id: 'hr1', name: 'Homeroom meeting', duration: 15, color: 'emerald', description: 'Morning routine.' }],
    displaySingleTime: true,
    tag: 'yes',
    sizeLabel: 'xs'
  },
  {
    id: 'passing_1',
    type: 'transition',
    name: 'Passing Period Gap',
    duration: 5
  },
  {
    id: 'period_1',
    type: 'period',
    name: 'Period 1',
    subTimers: [{ id: 'p1_sub', name: 'Content Block 1', duration: 40, color: 'rose', description: '' }],
    tag: 'same',
    sizeLabel: 'm'
  },
  {
    id: 'passing_2',
    type: 'transition',
    name: 'Passing Period Gap',
    duration: 5
  },
  {
    id: 'period_2',
    type: 'period',
    name: 'Period 2',
    subTimers: [{ id: 'p2_sub', name: 'Content Block 2', duration: 40, color: 'rose', description: '' }],
    tag: 'same',
    sizeLabel: 'm'
  },
  {
    id: 'snack_period',
    type: 'period',
    name: 'Snack',
    subTimers: [{ id: 'sn_sub', name: 'Snack Break', duration: 10, color: 'cyan', description: '' }],
    tag: 'yes',
    sizeLabel: 'm'
  },
  {
    id: 'period_3',
    type: 'period',
    name: 'Period 3',
    subTimers: [{ id: 'p3_sub', name: 'Content Block 3', duration: 40, color: 'rose', description: '' }],
    tag: 'same',
    sizeLabel: 'm'
  },
  {
    id: 'passing_3',
    type: 'transition',
    name: 'Passing Period Gap',
    duration: 5
  },
  {
    id: 'period_4',
    type: 'period',
    name: 'Period 4',
    subTimers: [{ id: 'p4_sub', name: 'Content Block 4', duration: 40, color: 'rose', description: '' }],
    tag: 'same',
    sizeLabel: 'm'
  },
  {
    id: 'lunch_trans',
    type: 'transition',
    name: 'Lunch Transition/UFW',
    duration: 5,
    sizeLabel: 'xxxs'
  },
  {
    id: 'lunch_period',
    type: 'period',
    name: 'Lunch',
    subTimers: [{ id: 'l_sub', name: 'Eating', duration: 30, color: 'slate', description: '' }],
    durationLabel: 'bye',
    sizeLabel: 'm'
  },
  {
    id: 'recess_period',
    type: 'period',
    name: 'Recess',
    subTimers: [{ id: 'r_sub', name: 'Play', duration: 30, color: 'slate', description: '' }],
    durationLabel: 'bye',
    sizeLabel: 'm'
  },
  {
    id: 'passing_4',
    type: 'transition',
    name: 'Passing Period Gap',
    duration: 5
  },
  {
    id: 'glows_grows',
    type: 'period',
    name: 'Glows Grows',
    subTimers: [{ id: 'gg_sub', name: 'Reflection', duration: 60, color: 'slate', description: '' }],
    sizeLabel: 'L'
  }
];

const LOCAL_STORAGE_KEY_ITEMS = 'bell_schedule_items_v2';
const LOCAL_STORAGE_KEY_START = 'bell_schedule_start_v2';
const LOCAL_STORAGE_KEY_SAVED = 'bell_schedule_saved_v2';

export default function App() {
  const [items, setItems] = React.useState<ScheduleItem[]>(() => {
    try {
      const persisted = localStorage.getItem(LOCAL_STORAGE_KEY_ITEMS);
      return persisted ? JSON.parse(persisted) : DEFAULT_ITEMS;
    } catch {
      return DEFAULT_ITEMS;
    }
  });

  // Automatically persist item updates (e.g., customSpeech, custom names)
  React.useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_ITEMS, JSON.stringify(items));
    } catch {}
  }, [items]);

  const [baseStartTime, setBaseStartTime] = React.useState<string>(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEY_START) || '08:00';
  });

  // Automatically persist baseStartTime update
  React.useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_START, baseStartTime);
    } catch {}
  }, [baseStartTime]);

  // Determines state lock - always active for ticking
  const [isSaved, setIsSaved] = React.useState<boolean>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY_SAVED);
    return saved === null ? true : saved === 'true';
  });

  const [currentTime, setCurrentTime] = React.useState(() => new Date());
  
  // DIAGNOSTICS & SIMULATION
  const [isSimulated, setIsSimulated] = React.useState(false);
  const [simulatedTimeOffset, setSimulatedTimeOffset] = React.useState(0); // in seconds
  const [timeSpeed, setTimeSpeed] = React.useState(1); // multiplier (e.g. 1, 60, etc)

  // SubTimer modal details
  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalSubTimer, setModalSubTimer] = React.useState<SubTimer | null>(null);
  const [modalMode, setModalMode] = React.useState<'edit' | 'view'>('view');
  
  // Need to remember which period has the sub-timer we edit
  const [editingPeriodId, setEditingPeriodId] = React.useState<string | null>(null);

  // For Chime alarms comparisons (prevent redundant triggers)
  const currentItemIdRef = React.useRef<string | null>(null);
  const currentSubTimerIdRef = React.useRef<string | null>(null);

  // Custom Logo state
  const [customLogo, setCustomLogo] = React.useState<CustomLogo | null>(() => {
    try {
      const saved = localStorage.getItem('bell_kiosk_custom_logo');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [brandTitle, setBrandTitle] = React.useState<string>(() => {
    try {
      return localStorage.getItem('bell_brand_title') || "Tee BB (Tee Broadcast Board)";
    } catch {
      return "Tee BB (Tee Broadcast Board)";
    }
  });

  const [brandSubtitle, setBrandSubtitle] = React.useState<string>(() => {
    try {
      return localStorage.getItem('bell_brand_subtitle') || "Pristine physical segment tracking & countdown maps";
    } catch {
      return "Pristine physical segment tracking & countdown maps";
    }
  });

  const [isEditingBrand, setIsEditingBrand] = React.useState<boolean>(false);
  const [tempBrandTitle, setTempBrandTitle] = React.useState<string>("");
  const [tempBrandSubtitle, setTempBrandSubtitle] = React.useState<string>("");

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_brand_title', brandTitle);
    } catch {}
  }, [brandTitle]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_brand_subtitle', brandSubtitle);
    } catch {}
  }, [brandSubtitle]);

  // --- DUAL MODE TIMING STATE (WALL-CLOCK & STOPWATCH COEXISTENCE) ---
  const [timingMode, setTimingMode] = React.useState<'wall-clock' | 'stopwatch'>(() => {
    try {
      return (localStorage.getItem('bell_schedule_timing_mode') as 'wall-clock' | 'stopwatch') || 'wall-clock';
    } catch {
      return 'wall-clock';
    }
  });

  const [stopwatchIsPlaying, setStopwatchIsPlaying] = React.useState(false);
  const [stopwatchActiveIdx, setStopwatchActiveIdx] = React.useState(0);
  const [stopwatchActiveSubIdx, setStopwatchActiveSubIdx] = React.useState(0);
  const [stopwatchRemainingSeconds, setStopwatchRemainingSeconds] = React.useState(0);

  // --- TTS / SPEECH SYNTHESIS GLOBAL OPTIONS ---
  const [ttsEnabled, setTtsEnabled] = React.useState<boolean>(() => {
    try {
      const persisted = localStorage.getItem('bell_schedule_tts_enabled');
      return persisted !== 'false'; // default to true
    } catch {
      return true;
    }
  });

  const [ttsSpeechRate, setTtsSpeechRate] = React.useState<number>(() => {
    try {
      const persisted = localStorage.getItem('bell_schedule_tts_rate');
      return persisted ? parseFloat(persisted) : 0.7; // default to 0.7 (TeeTime speed)
    } catch {
      return 0.7;
    }
  });

  const [ttsVoiceURI, setTtsVoiceURI] = React.useState<string>(() => {
    try {
      return localStorage.getItem('bell_schedule_tts_voice_uri') || '';
    } catch {
      return '';
    }
  });

  const [alarmsEnabled, setAlarmsEnabled] = React.useState<boolean>(() => {
    try {
      const persisted = localStorage.getItem('bell_schedule_alarms_enabled');
      return persisted !== 'false'; // default to true
    } catch {
      return true;
    }
  });

  const [rainbowAlarmEnabled, setRainbowAlarmEnabled] = React.useState<boolean>(() => {
    try {
      const persisted = localStorage.getItem('bell_schedule_rainbow_enabled');
      return persisted !== 'false'; // default to true
    } catch {
      return true;
    }
  });

  const [alarmTriggerMode, setAlarmTriggerMode] = React.useState<'all' | 'period_only'>(() => {
    try {
      const persisted = localStorage.getItem('bell_schedule_alarm_trigger_mode');
      return (persisted === 'period_only') ? 'period_only' : 'all';
    } catch {
      return 'all';
    }
  });

  // Photomosh Glitch States
  const [isGlitched, setIsGlitched] = React.useState<boolean>(false);
  const [glitchEffects, setGlitchEffects] = React.useState<string[]>(["shake", "scanlines", "chromatic"]);

  const handleToggleGlitch = () => setIsGlitched(!isGlitched);

  const handleRandomGlitch = () => {
    const pool = ["shake", "scanlines", "chromatic", "flicker", "invert", "hue-rotate", "noise"];
    const count = 2 + Math.floor(Math.random() * 4);
    const shuffled = [...pool].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, count);
    setGlitchEffects(selected);
    setIsGlitched(true);
  };

  // Persist TTS and alarm configs
  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_tts_enabled', String(ttsEnabled));
    } catch {}
  }, [ttsEnabled]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_tts_rate', String(ttsSpeechRate));
    } catch {}
  }, [ttsSpeechRate]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_tts_voice_uri', ttsVoiceURI);
    } catch {}
  }, [ttsVoiceURI]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_alarms_enabled', String(alarmsEnabled));
    } catch {}
  }, [alarmsEnabled]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_rainbow_enabled', String(rainbowAlarmEnabled));
    } catch {}
  }, [rainbowAlarmEnabled]);

  React.useEffect(() => {
    try {
      localStorage.setItem('bell_schedule_alarm_trigger_mode', alarmTriggerMode);
    } catch {}
  }, [alarmTriggerMode]);

  // Calculates speech rate automatically based on characters length:
  // Speed up longer texts, use comfortable standard speed for shorter texts.
  const getAutomaticSpeechRate = (text: string): number => {
    if (text.length > 50) return 1.0;
    if (text.length > 30) return 0.85;
    return 0.7; // pristine default speed
  };

  // Trigger automated Speech Synthesis announces with automatic speech rate
  const triggerTTSAnnouncement = (text: string) => {
    if (!ttsEnabled) return;
    const autoSpeechRate = getAutomaticSpeechRate(text);
    import('./components/SoundEffects').then(({ speakText }) => {
      speakText(text, autoSpeechRate, ttsVoiceURI);
    });
  };

  // Helper function to resolve the standard duration in seconds for a specific timer slot
  const getStopwatchDuration = (idx: number, subIdx: number, list: ScheduleItem[]): number => {
    const item = list[idx];
    if (!item) return 0;
    if (item.type === 'period') {
      const period = item as Period;
      const sub = period.subTimers[subIdx];
      return sub ? Math.round(sub.duration * 60) : 0;
    } else {
      const transition = item as Transition;
      return Math.round(transition.duration * 60);
    }
  };

  // --- URL SHARE DETECTOR & AUTO-IMPORTER (Imports shared TeeTime JSON/Base64 states) ---
  React.useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const shareData = params.get('share');
      if (shareData) {
        const decoded = decodeShareData(shareData);
        if (decoded) {
          const imported = importFromTeeTime(decoded);
          if (imported && imported.length > 0) {
            setItems(imported);
            localStorage.setItem(LOCAL_STORAGE_KEY_ITEMS, JSON.stringify(imported));
            
            // Switch lock to un-saved so they can view/edit, or let it auto-save
            setIsSaved(true);
            localStorage.setItem(LOCAL_STORAGE_KEY_SAVED, 'true');

            // Set default timing mode to stopwatch since shared strings are task sequences
            setTimingMode('stopwatch');
            localStorage.setItem('bell_schedule_timing_mode', 'stopwatch');

            setTimeout(() => {
              alert("🎉 Schedule imported successfully from shared TeeTime timer preset! Timing mode switched to Stopwatch Sequence.");
            }, 150);

            // Strip the parameter from address bar cleanly
            const cleanUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
            window.history.replaceState({ path: cleanUrl }, '', cleanUrl);
          }
        }
      }
    } catch (e) {
      console.error("Failed to parse share data from URL query params:", e);
    }
  }, []);

  // Time ticker: updates currentTime state (Standard 0.1s tick)
  React.useEffect(() => {
    const interval = setInterval(() => {
      if (isSimulated) {
        // Fast-forward or offset clock path
        setSimulatedTimeOffset(prev => prev + (timeSpeed * 0.1));
      }
      setCurrentTime(new Date());
    }, 100);

    return () => clearInterval(interval);
  }, [isSimulated, timeSpeed]);

  // Compute actual date simulated representation
  const activeDate = React.useMemo(() => {
    if (!isSimulated) return currentTime;
    const realSeconds = currentTime.getHours() * 3600 + currentTime.getMinutes() * 60 + currentTime.getSeconds();
    const simulatedTotalSeconds = (realSeconds + simulatedTimeOffset) % 86400;
    
    // Construct simulated date
    const d = new Date(currentTime);
    d.setHours(Math.floor(simulatedTotalSeconds / 3600));
    d.setMinutes(Math.floor((simulatedTotalSeconds % 3600) / 60));
    d.setSeconds(Math.floor(simulatedTotalSeconds % 60));
    return d;
  }, [currentTime, isSimulated, simulatedTimeOffset]);

  const currentTimeInSeconds = React.useMemo(() => {
    return activeDate.getHours() * 3600 + activeDate.getMinutes() * 60 + activeDate.getSeconds();
  }, [activeDate]);

  const currentTimeStr = React.useMemo(() => {
    const h = activeDate.getHours();
    const m = activeDate.getMinutes();
    const s = activeDate.getSeconds();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const dispH = h % 12 === 0 ? 12 : h % 12;
    return `${dispH.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')} ${ampm}`;
  }, [activeDate]);

  // Convert "HH:MM" to seconds in the day
  const parseTimeToSeconds = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    return (h || 0) * 3600 + (m || 0) * 60;
  };

  // Compile exact absolute bounds of Periods and transitions in Seconds of the Day
  const scheduleBounds = React.useMemo(() => {
    let lastSeconds = parseTimeToSeconds(baseStartTime);

    return items.map((item) => {
      const start = lastSeconds;
      let durationMinutes = 0;
      if (item.type === 'period') {
        durationMinutes = item.subTimers.reduce((s, t) => s + t.duration, 0);
      } else {
        durationMinutes = item.duration;
      }
      const end = start + Math.round(durationMinutes * 60);
      lastSeconds = end;
      return {
        id: item.id,
        type: item.type,
        start,
        end,
      };
    });
  }, [baseStartTime, items]);

  // --- STOPWATCH DECREMENT TIMER INTERACTION ---
  React.useEffect(() => {
    if (timingMode !== 'stopwatch' || !stopwatchIsPlaying) return;

    const stopwatchInterval = setInterval(() => {
      setStopwatchRemainingSeconds(prev => {
        if (prev <= 1) {
          // Trigger next segment advance immediately
          setTimeout(() => {
            handleAdvanceStopwatch();
          }, 50);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(stopwatchInterval);
  }, [timingMode, stopwatchIsPlaying, stopwatchActiveIdx, stopwatchActiveSubIdx, items]);

  // Automatically reset stopwatch seconds if active index dials change
  React.useEffect(() => {
    if (items.length > 0) {
      const duration = getStopwatchDuration(stopwatchActiveIdx, stopwatchActiveSubIdx, items);
      setStopwatchRemainingSeconds(duration);
    }
  }, [stopwatchActiveIdx, stopwatchActiveSubIdx, items, timingMode]);

  // --- MANUAL STOPWATCH HANDLERS (Same controls as TeeTime) ---
  const handleAdvanceStopwatch = () => {
    const currentItem = items[stopwatchActiveIdx];
    if (!currentItem) return;

    if (currentItem.type === 'period') {
      const period = currentItem as Period;
      if (stopwatchActiveSubIdx + 1 < period.subTimers.length) {
        setStopwatchActiveSubIdx(prev => prev + 1);
        const nextSub = period.subTimers[stopwatchActiveSubIdx + 1];
        if (alarmTriggerMode !== 'period_only') {
          if (nextSub && nextSub.voiceDisabled !== true && period.voiceDisabled !== true) {
            const speechText = nextSub.customSpeech && nextSub.customSpeech.trim() !== ''
              ? nextSub.customSpeech
              : `Starting task: ${nextSub.name}`;
            triggerTTSAnnouncement(speechText);
          }
          if (alarmsEnabled) {
            playSubtimerChime();
          }
        }
        return;
      }
    }

    const nextIdx = stopwatchActiveIdx + 1;
    if (nextIdx < items.length) {
      setStopwatchActiveIdx(nextIdx);
      const nextItem = items[nextIdx];
      if (nextItem.type === 'period') {
        setStopwatchActiveSubIdx(0);
        const firstSub = (nextItem as Period).subTimers[0];
        const taskStr = (firstSub && firstSub.voiceDisabled !== true && nextItem.voiceDisabled !== true) ? `. First task is ${firstSub.name}` : "";
        if (nextItem.voiceDisabled !== true) {
          const speechText = nextItem.customSpeech && nextItem.customSpeech.trim() !== ''
            ? nextItem.customSpeech
            : `${nextItem.name} starts now${taskStr}`;
          triggerTTSAnnouncement(speechText);
        }
        if (alarmsEnabled) {
          playBellChime();
        }
      } else {
        setStopwatchActiveSubIdx(-1);
        if (nextItem.voiceDisabled !== true) {
          const speechText = nextItem.customSpeech && nextItem.customSpeech.trim() !== ''
            ? nextItem.customSpeech
            : `${nextItem.name || "Passing gap"} starting for ${nextItem.duration} minutes.`;
          triggerTTSAnnouncement(speechText);
        }
        if (alarmsEnabled) {
          playTransitionChime();
        }
      }
    } else {
      setStopwatchIsPlaying(false);
      setStopwatchActiveIdx(0);
      setStopwatchActiveSubIdx(0);
      triggerTTSAnnouncement("All timers completed successfully!");
      if (alarmsEnabled) {
        playBellChime();
      }
    }
  };

  const handleRegressStopwatch = () => {
    const currentItem = items[stopwatchActiveIdx];
    if (!currentItem) return;

    if (currentItem.type === 'period' && stopwatchActiveSubIdx > 0) {
      setStopwatchActiveSubIdx(prev => prev - 1);
      const prevSub = (currentItem as Period).subTimers[stopwatchActiveSubIdx - 1];
      if (alarmTriggerMode !== 'period_only') {
        if (prevSub && prevSub.voiceDisabled !== true && currentItem.voiceDisabled !== true) {
          const speechText = prevSub.customSpeech && prevSub.customSpeech.trim() !== ''
            ? prevSub.customSpeech
            : `Back to tasks: ${prevSub.name}`;
          triggerTTSAnnouncement(speechText);
        }
        if (alarmsEnabled) {
          playSubtimerChime();
        }
      }
      return;
    }

    const prevIdx = stopwatchActiveIdx - 1;
    if (prevIdx >= 0) {
      setStopwatchActiveIdx(prevIdx);
      const prevItem = items[prevIdx];
      if (prevItem.type === 'period') {
        const period = prevItem as Period;
        setStopwatchActiveSubIdx(period.subTimers.length - 1);
        const lastSub = period.subTimers[period.subTimers.length - 1];
        const taskStr = (lastSub && lastSub.voiceDisabled !== true && period.voiceDisabled !== true) ? `. Task is ${lastSub.name}` : "";
        if (period.voiceDisabled !== true) {
          const speechText = period.customSpeech && period.customSpeech.trim() !== ''
            ? period.customSpeech
            : `Returned and starting: ${period.name}${taskStr}`;
          triggerTTSAnnouncement(speechText);
        }
        if (alarmsEnabled) {
          playBellChime();
        }
      } else {
        setStopwatchActiveSubIdx(-1);
        if (prevItem.voiceDisabled !== true) {
          const speechText = prevItem.customSpeech && prevItem.customSpeech.trim() !== ''
            ? prevItem.customSpeech
            : `Returned to gap slide: ${prevItem.name || "Passing Gap"}`;
          triggerTTSAnnouncement(speechText);
        }
        if (alarmsEnabled) {
          playTransitionChime();
        }
      }
    } else {
      const dur = getStopwatchDuration(0, 0, items);
      setStopwatchRemainingSeconds(dur);
    }
  };

  const handleResetStopwatch = () => {
    setStopwatchIsPlaying(false);
    setStopwatchActiveIdx(0);
    setStopwatchActiveSubIdx(0);
    const firstDur = getStopwatchDuration(0, 0, items);
    setStopwatchRemainingSeconds(firstDur);
    triggerTTSAnnouncement("Timers reset and ready.");
  };

  // Determine ACTIVE Row State (Derived from clock or stopwatch)
  const activeState = React.useMemo(() => {
    if (timingMode === 'wall-clock') {
      const nowSecs = currentTimeInSeconds;

      // Find if current time falls into any schedule duration bound
      const activeIdx = scheduleBounds.findIndex(b => nowSecs >= b.start && nowSecs < b.end);

      if (activeIdx === -1) {
        return {
          activeItem: null,
          activeIdx: -1,
          remainingSeconds: 0,
          elapsedSeconds: 0,
          activeSubTimer: null,
          activeSubTimerIdx: -1,
          subTimerElapsedSeconds: 0,
          subTimerRemainingSeconds: 0,
          nextItemName: scheduleBounds.length > 0 && nowSecs < scheduleBounds[0].start
            ? items[0].name
            : null
        };
      }

      const bound = scheduleBounds[activeIdx];
      const item = items[activeIdx];
      const elapsedSeconds = nowSecs - bound.start;
      const remainingSeconds = bound.end - nowSecs;

      let activeSubTimer: SubTimer | null = null;
      let activeSubTimerIdx = -1;
      let subTimerElapsedSeconds = 0;
      let subTimerRemainingSeconds = 0;

      if (item.type === 'period') {
        const period = item as Period;
        let currentSubStart = bound.start;

        for (let sIdx = 0; sIdx < period.subTimers.length; sIdx++) {
          const sub = period.subTimers[sIdx];
          const durSecs = Math.round(sub.duration * 60);
          const currentSubEnd = currentSubStart + durSecs;

          if (nowSecs >= currentSubStart && nowSecs < currentSubEnd) {
            activeSubTimer = sub;
            activeSubTimerIdx = sIdx;
            subTimerElapsedSeconds = nowSecs - currentSubStart;
            subTimerRemainingSeconds = currentSubEnd - nowSecs;
            break;
          }
          currentSubStart = currentSubEnd;
        }
      }

      // Determine upcoming schedule label
      let nextItemName = null;
      if (activeIdx + 1 < items.length) {
        const next = items[activeIdx + 1];
        nextItemName = next.type === 'period' ? next.name : (next.name || "Passing Gap");
      }

      return {
        activeItem: item,
        activeIdx,
        elapsedSeconds,
        remainingSeconds,
        activeSubTimer,
        activeSubTimerIdx,
        subTimerElapsedSeconds,
        subTimerRemainingSeconds,
        nextItemName,
      };
    } else {
      // STOPWATCH INTERVAL RUN TIME DERIVATIVES
      const item = items[stopwatchActiveIdx] || null;
      if (!item) {
        return {
          activeItem: null,
          activeIdx: -1,
          remainingSeconds: 0,
          elapsedSeconds: 0,
          activeSubTimer: null,
          activeSubTimerIdx: -1,
          subTimerElapsedSeconds: 0,
          subTimerRemainingSeconds: 0,
          nextItemName: null
        };
      }

      let activeSubTimer: SubTimer | null = null;
      let activeSubTimerIdx = -1;
      let subTimerRemainingSeconds = 0;
      let subTimerElapsedSeconds = 0;

      if (item.type === 'period') {
        const period = item as Period;
        activeSubTimerIdx = stopwatchActiveSubIdx;
        activeSubTimer = period.subTimers[stopwatchActiveSubIdx] || null;
        subTimerRemainingSeconds = stopwatchRemainingSeconds;
        subTimerElapsedSeconds = activeSubTimer ? Math.max(0, Math.round(activeSubTimer.duration * 60) - stopwatchRemainingSeconds) : 0;
      } else {
        subTimerRemainingSeconds = stopwatchRemainingSeconds;
      }

      let nextItemName = null;
      if (stopwatchActiveIdx + 1 < items.length) {
        const next = items[stopwatchActiveIdx + 1];
        nextItemName = next.type === 'period' ? next.name : (next.name || "Passing Gap");
      }

      return {
        activeItem: item,
        activeIdx: stopwatchActiveIdx,
        elapsedSeconds: 0,
        remainingSeconds: stopwatchRemainingSeconds,
        activeSubTimer,
        activeSubTimerIdx,
        subTimerElapsedSeconds,
        subTimerRemainingSeconds,
        nextItemName,
      };
    }
  }, [
    timingMode, currentTimeInSeconds, items, scheduleBounds,
    stopwatchActiveIdx, stopwatchActiveSubIdx, stopwatchRemainingSeconds
  ]);

  // CHIME EFFECTS & NOTIFICATION TRIGGER: Trigger audio synthesizer bells and Speech alerts
  React.useEffect(() => {
    if (!isSaved && !isSimulated) return; // Do not ring chimes unless saved or simulating!

    // Only apply automatisations in wall-clock mode. Stopwatch manages sound/speaks procedurally in handlers.
    if (timingMode !== 'wall-clock') return;

    const currentItem = activeState.activeItem;
    const activeSub = activeState.activeSubTimer;

    // Transition chimes
    if (currentItem) {
      if (currentItem.id !== currentItemIdRef.current) {
        currentItemIdRef.current = currentItem.id;
        if (currentItem.type === 'period') {
          if (alarmsEnabled) {
            playBellChime();
          }
          if (currentItem.voiceDisabled !== true) {
            const firstSub = (currentItem as Period).subTimers[0];
            const firstSubStr = (firstSub && firstSub.voiceDisabled !== true) ? `. First task is ${firstSub.name}` : "";
            const speechText = currentItem.customSpeech && currentItem.customSpeech.trim() !== ''
              ? currentItem.customSpeech
              : `${currentItem.name} starts now${firstSubStr}`;
            triggerTTSAnnouncement(speechText);
          }
        } else {
          if (alarmsEnabled) {
            playTransitionChime();
          }
          if (currentItem.voiceDisabled !== true) {
            const speechText = currentItem.customSpeech && currentItem.customSpeech.trim() !== ''
              ? currentItem.customSpeech
              : `${currentItem.name || "Passing gap"} starting for ${currentItem.duration} minutes.`;
            triggerTTSAnnouncement(speechText);
          }
        }
      }
    } else {
      currentItemIdRef.current = null;
    }

    // Sub-timer switch chime inside same period
    if (activeSub) {
      if (activeSub.id !== currentSubTimerIdRef.current) {
        currentSubTimerIdRef.current = activeSub.id;
        // Avoid double triggering simultaneously with bell
        if (activeState.activeSubTimerIdx > 0) {
          if (activeSub.voiceDisabled !== true && currentItem?.voiceDisabled !== true) {
            if (alarmTriggerMode !== 'period_only') {
              if (alarmsEnabled) {
                playSubtimerChime();
              }
              const speechText = activeSub.customSpeech && activeSub.customSpeech.trim() !== ''
                ? activeSub.customSpeech
                : `Starting task: ${activeSub.name}`;
              triggerTTSAnnouncement(speechText);
            }
          }
        }
      }
    } else {
      currentSubTimerIdRef.current = null;
    }
  }, [activeState.activeItem, activeState.activeSubTimer, activeState.activeSubTimerIdx, isSaved, isSimulated, timingMode, alarmsEnabled, alarmTriggerMode]);

  // MAIN ACTIONS
  const handleSave = () => {
    localStorage.setItem(LOCAL_STORAGE_KEY_ITEMS, JSON.stringify(items));
    localStorage.setItem(LOCAL_STORAGE_KEY_START, baseStartTime);
    localStorage.setItem(LOCAL_STORAGE_KEY_SAVED, 'true');
    setIsSaved(true);
  };

  const handleUnlock = () => {
    setIsSaved(false);
    localStorage.setItem(LOCAL_STORAGE_KEY_SAVED, 'false');
  };

  const handleResetToDefault = () => {
    if (window.confirm("Restore premium default school periods? This clears custom cells.")) {
      setItems(DEFAULT_ITEMS);
      setBaseStartTime('08:00');
      setIsSaved(false);
      localStorage.removeItem(LOCAL_STORAGE_KEY_ITEMS);
      localStorage.removeItem(LOCAL_STORAGE_KEY_START);
      localStorage.setItem(LOCAL_STORAGE_KEY_SAVED, 'false');
    }
  };

  // Sub-Timer cell managers
  const handleOpenSubTimerModal = (sub: SubTimer, mode: 'edit' | 'view') => {
    setModalSubTimer(sub);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleSaveSubTimer = (updated: SubTimer) => {
    const updatedItems = items.map(itm => {
      if (itm.type === 'period') {
        const period = itm as Period;
        if (period.subTimers.some(s => s.id === updated.id)) {
          return {
            ...period,
            subTimers: period.subTimers.map(s => s.id === updated.id ? updated : s),
          };
        }
      }
      return itm;
    });
    setItems(updatedItems);
    setModalOpen(false);
  };

  const handleAddSubTimer = (periodId: string) => {
    const newSub: SubTimer = {
      id: 'sub_' + Date.now() + Math.random().toString(36).substr(2, 4),
      name: 'Interactive Section',
      duration: 15,
      color: 'indigo',
      description: 'Activity details and milestones',
    };

    setItems(prev => prev.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        return {
          ...period,
          subTimers: [...period.subTimers, newSub],
        };
      }
      return itm;
    }));
  };

  const handleDuplicateSubTimer = (periodId: string, sub: SubTimer) => {
    const duplicated: SubTimer = {
      ...sub,
      id: 'sub_dup_' + Date.now() + Math.random().toString(36).substr(2, 4),
      name: `${sub.name} (Copy)`,
    };

    setItems(prev => prev.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        return {
          ...period,
          subTimers: [...period.subTimers, duplicated],
        };
      }
      return itm;
    }));
  };

  const handleRemoveSubTimer = (periodId: string, subId: string) => {
    setItems(prev => prev.map(itm => {
      if (itm.id === periodId && itm.type === 'period') {
        const period = itm as Period;
        return {
          ...period,
          subTimers: period.subTimers.filter(s => s.id !== subId),
        };
      }
      return itm;
    }));
  };

  const handleDuplicatePeriod = (periodId: string) => {
    const target = items.find(i => i.id === periodId && i.type === 'period') as Period;
    if (!target) return;

    // Clone target
    const duplicatedPeriod: Period = {
      ...target,
      id: 'period_dup_' + Date.now() + Math.random().toString(36).substr(2, 4),
      name: `${target.name} (Duplicate)`,
      subTimers: target.subTimers.map(s => ({
        ...s,
        id: 'sub_dup_' + Date.now() + Math.random().toString(36).substr(2, 4),
      }))
    };

    // Find index of target to insert just underneath
    const idx = items.findIndex(itm => itm.id === periodId);
    const copy = [...items];
    copy.splice(idx + 1, 0, duplicatedPeriod);
    setItems(copy);
  };

  const handleRemoveItem = (id: string) => {
    setItems(prev => prev.filter(itm => itm.id !== id));
  };

  const handleShareSchedule = () => {
    try {
      const exportData = exportToTeeTime(items);
      const encoded = encodeShareData(exportData);
      if (encoded) {
        const shareURL = `${window.location.protocol}//${window.location.host}${window.location.pathname}?share=${encoded}`;
        navigator.clipboard.writeText(shareURL)
          .then(() => {
            alert("🎉 Shareable Preset Link copied to clipboard!\n\nThis link is fully dual-compatible with native Bell Schedules and TeeTime classrooms formats!");
          })
          .catch(() => {
            prompt("Successfully encoded! Copy this share link manually:", shareURL);
          });
      }
    } catch {
      alert("Failed creating share parameters.");
    }
  };

  return (
    <div className={`min-h-screen bg-[#FFF5F6] p-4 md:p-8 selection:bg-indigo-100 transition-all duration-300 relative ${
      isGlitched ? "overflow-x-hidden mosh-container-glitched" : ""
    } ${
      isGlitched && glitchEffects.includes("flicker") ? "mosh-flicker-glitched" : ""
    } ${
      isGlitched && glitchEffects.includes("scanlines") ? "mosh-overlay-scanlines" : ""
    } ${
      isGlitched && glitchEffects.includes("noise") ? "mosh-noise-overlay" : ""
    }`}>
      
      {/* PhotoMosh Glitch Indicator Control Bar */}
      {isGlitched && (
        <div className="max-w-7xl mx-auto mb-4 bg-slate-950 border border-indigo-500 rounded-3xl p-3 md:px-5 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-400 font-mono shadow-md animate-pulse">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EF103B] animate-ping" />
            <span className="font-extrabold text-white uppercase tracking-wider text-[11px]">PHOTOMOSH ENVELOPE ACTIVE:</span>
            <span className="text-[#EF103B] font-black uppercase text-[10px] tracking-widest bg-rose-50 px-2 py-0.5 rounded-md border border-rose-100">
              {glitchEffects.join(" • ").toUpperCase()}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRandomGlitch}
              className="px-2.5 py-1 bg-indigo-900/40 hover:bg-indigo-900/70 border border-indigo-400/30 text-indigo-200 hover:text-white rounded-lg transition-all text-[11px] font-bold cursor-pointer"
            >
              🎲 Randomize Presets
            </button>
            <button
              onClick={() => setIsGlitched(false)}
              className="px-2.5 py-1 bg-[#EF103B] hover:bg-rose-700 text-white rounded-lg transition-all text-[11px] font-black cursor-pointer shadow-sm"
            >
              Disable Glitch
            </button>
          </div>
        </div>
      )}

      {/* Visual Workspace Hero */}
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Live Active Countdown Viewer (Always available showing live state) */}
        <ActiveTimerView
          currentPeriod={activeState.activeItem?.type === 'period' ? activeState.activeItem as Period : null}
          currentTransition={activeState.activeItem?.type === 'transition' ? activeState.activeItem as Transition : null}
          nextItemName={activeState.nextItemName}
          currentTimeStr={currentTimeStr}
          activeSubTimer={activeState.activeSubTimer}
          activeSubTimerIdx={activeState.activeSubTimerIdx}
          subTimerElapsedSeconds={activeState.subTimerElapsedSeconds}
          subTimerRemainingSeconds={activeState.subTimerRemainingSeconds}
          periodElapsedSeconds={activeState.elapsedSeconds}
          periodRemainingSeconds={activeState.remainingSeconds}
          isScheduleRunning={isSaved}
          onSubTimerClick={handleOpenSubTimerModal}
          isSimulated={isSimulated}
          setIsSimulated={setIsSimulated}
          simulatedTimeOffset={simulatedTimeOffset}
          setSimulatedTimeOffset={setSimulatedTimeOffset}
          timeSpeed={timeSpeed}
          setTimeSpeed={setTimeSpeed}
          currentTimeInSeconds={currentTimeInSeconds}
          
          // Additional props for Kiosk mode
          items={items}
          activeIdx={activeState.activeIdx}
          scheduleBounds={scheduleBounds}
          activeDate={activeDate}
          
          // Dual timing modes parameters
          timingMode={timingMode}
          setTimingMode={setTimingMode}
          stopwatchIsPlaying={stopwatchIsPlaying}
          setStopwatchIsPlaying={setStopwatchIsPlaying}
          onAdvanceStopwatch={handleAdvanceStopwatch}
          onRegressStopwatch={handleRegressStopwatch}
          onResetStopwatch={handleResetStopwatch}
          
          // Speech synthesis options
          ttsEnabled={ttsEnabled}
          setTtsEnabled={setTtsEnabled}
          ttsSpeechRate={ttsSpeechRate}
          setTtsSpeechRate={setTtsSpeechRate}
          ttsVoiceURI={ttsVoiceURI}
          setTtsVoiceURI={setTtsVoiceURI}
          alarmsEnabled={alarmsEnabled}
          setAlarmsEnabled={setAlarmsEnabled}
          rainbowAlarmEnabled={rainbowAlarmEnabled}
          setRainbowAlarmEnabled={setRainbowAlarmEnabled}
          alarmTriggerMode={alarmTriggerMode}
          setAlarmTriggerMode={setAlarmTriggerMode}
          setItems={setItems}

          // Custom logo props
          customLogo={customLogo}
          setCustomLogo={setCustomLogo}

          // Glitch photomosh props
          isGlitched={isGlitched}
          setIsGlitched={setIsGlitched}
          glitchEffects={glitchEffects}
          onRandomGlitch={handleRandomGlitch}

          // Brand management props
          brandTitle={brandTitle}
          setBrandTitle={setBrandTitle}
          brandSubtitle={brandSubtitle}
          setBrandSubtitle={setBrandSubtitle}
          isEditingBrand={isEditingBrand}
          setIsEditingBrand={setIsEditingBrand}
          tempBrandTitle={tempBrandTitle}
          setTempBrandTitle={setTempBrandTitle}
          tempBrandSubtitle={tempBrandSubtitle}
          setTempBrandSubtitle={setTempBrandSubtitle}
          onShareSchedule={handleShareSchedule}
          onResetToDefault={handleResetToDefault}
        />

        {/* SpreadSheet Customization Interface */}
        <SpreadsheetView
          baseStartTime={baseStartTime}
          setBaseStartTime={setBaseStartTime}
          items={items}
          setItems={setItems}
          onSubTimerClick={handleOpenSubTimerModal}
          onAddSubTimer={handleAddSubTimer}
          onDuplicateSubTimer={handleDuplicateSubTimer}
          onRemoveSubTimer={handleRemoveSubTimer}
          onDuplicatePeriod={handleDuplicatePeriod}
          onRemoveItem={handleRemoveItem}
          readOnly={isSaved}
          onUnlock={handleUnlock}
          onSave={handleSave}
        />

        {/* Detailed Modal popup */}
        <SubTimerModal
          isOpen={modalOpen}
          subTimer={modalSubTimer}
          mode={modalMode}
          onClose={() => setModalOpen(false)}
          onSave={handleSaveSubTimer}
        />

      </div>
    </div>
  );
}
