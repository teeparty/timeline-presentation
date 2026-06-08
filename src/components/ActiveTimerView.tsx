import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { GimpWhiteboard } from "./GimpWhiteboard";
import {
  Bell,
  Share2,
  Zap,
  Clock,
  Play,
  Pause,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Volume2,
  Sparkles,
  Sliders,
  VolumeX,
  SkipForward,
  SkipBack,
  Settings,
  Award,
  Minimize2,
  Maximize2,
  SlidersHorizontal,
  Sun,
  Cloud,
  CloudRain,
  CloudSnow,
  Wind,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  HelpCircle,
  BookOpen,
  Terminal,
  Moon,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Save,
  ZoomIn,
  ZoomOut,
  MousePointer,
  Grid,
  Lock,
  Unlock,
  Paintbrush,
  Hand,
  Code,
  ArrowLeft,
  ArrowRight,
  Home,
  Globe,
  ExternalLink,
  Search,
  Copy,
  ChevronDown,
  ChevronUp,
  Layers,
  Eye,
  EyeOff,
  Activity,
  PlayCircle,
} from "lucide-react";
import { Period, Transition, SubTimer, ScheduleItem, CustomLogo } from "../types";
import {
  colorMap,
  resolveSubTimerColors,
  resolvePeriodColors,
} from "../lib/colors";
import { stopAllAlarmsAndVoices } from "./SoundEffects";

export interface KioskCanvasObject {
  id: string;
  type: 'countdown' | 'weather' | 'timetable' | 'bulletins-list' | 'custom-widget' | 'message-wall' | 'individual-card' | 'webpage' | 'gimp-whiteboard' | 'clock' | 'current-activity' | 'presentation-title' | 'media';
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  content?: string;
  bgColor?: string;
  iconIndex?: number;
  stickyNotes?: { id: string; text: string; color: string; x: number; y: number }[];
  color?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  fontStyle?: string;
  toolbarMinimized?: boolean;
  isLocked?: boolean;
  isCollapsed?: boolean;
  lastHeightBeforeCollapse?: number;
}

export interface KioskAnnouncement {
  id: string;
  title: string;
  content: string;
  type: "info" | "warning" | "alert" | "success";
  timestamp: string;
}

export interface KioskCustomWidget {
  id: string;
  title: string;
  content: string;
  bgColor: string;
  iconIndex: number;
  colSpan?: number;
}

export interface LineBehaviorRule {
  id: string;
  color: string;
  name: string;
  behavior: 'grid_align' | 'magnetic_attract' | 'repel_away' | 'equalize_size' | 'apply_theme' | 'lock_toggle';
  isActive: boolean;
  distanceThreshold?: number;
}

const getLgColSpanClass = (span: number): string => {
  switch (span) {
    case 3:
      return "lg:col-span-3";
    case 4:
      return "lg:col-span-4";
    case 6:
      return "lg:col-span-6";
    case 8:
      return "lg:col-span-8";
    case 12:
    default:
      return "lg:col-span-12";
  }
};

interface WebpageBrowserObjectProps {
  obj: KioskCanvasObject;
  objColor: string;
  objFontFamily: string;
  setKioskObjects: React.Dispatch<React.SetStateAction<KioskCanvasObject[]>>;
  setActiveSelectedObjId: (id: string | null) => void;
  isCovered: boolean;
  showAlertNotification?: (msg: string) => void;
  
  // Connected Schedule Integration properties
  currentTimeStr?: string;
  currentPeriod?: Period | null;
  currentTransition?: Transition | null;
  periodRemainingSeconds?: number;
  nextItemName?: string | null;
  items?: ScheduleItem[];
  activeIdx?: number;
}

// Concrete interactive data seeds for local applet states
interface TeeBooking {
  id: string;
  time: string;
  players: string[];
  course: string;
  cart: string;
  handicap: string;
  status: "Confirmed" | "Pending";
}

interface LeaderboardPlayer {
  id: string;
  rank: number;
  name: string;
  score: number; // relative to par (e.g. -5, 0, +2)
  thru: string;  // "F", "16", "9"
  today: string; // "-3", "E", "+2"
  cheers: number;
  roundScores: number[]; // 18 holes
}

interface ChatMessage {
  id: string;
  user: string;
  role: string;
  text: string;
  time: string;
}

// Helper functions to serialize and base64-encode schedule items to TeeTime compatible URL state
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

function exportToTeeTime(scheduleItems: ScheduleItem[]): any {
  if (!scheduleItems || scheduleItems.length === 0) return [];
  const periodsOnly = scheduleItems.filter(itm => itm && itm.type === 'period') as Period[];
  return [
    {
      id: `group_${Date.now()}`,
      name: "SHARED TIMER LIST",
      description: "Compatible with TeeTime & Bell Schedule",
      timers: periodsOnly.map(period => ({
        id: period.id,
        name: period.name,
        duration: (period.subTimers || []).reduce((acc, sub) => acc + (sub.duration || 0), 0) * 60,
        color: period.color || "#EF103B",
        tasks: (period.subTimers || []).map(sub => ({
          id: sub.id,
          name: sub.name,
          duration: (sub.duration || 1) * 60,
          color: sub.color || "#EF103B"
        }))
      }))
    }
  ];
}

export const WebpageBrowserObject: React.FC<WebpageBrowserObjectProps> = ({
  obj,
  objColor,
  objFontFamily,
  setKioskObjects,
  setActiveSelectedObjId,
  isCovered,
  showAlertNotification,
  currentTimeStr = "12:00 PM",
  currentPeriod,
  currentTransition,
  periodRemainingSeconds = 0,
  nextItemName,
  items = [],
  activeIdx = 0,
}) => {
  const defaultUrl = "app:launchpad";
  const currentUrl = obj.content || defaultUrl;

  const [inputUrl, setInputUrl] = React.useState(currentUrl);
  const [history, setHistory] = React.useState<string[]>([currentUrl]);
  const [historyIndex, setHistoryIndex] = React.useState(0);
  const [reloadKey, setReloadKey] = React.useState(0);

  // TeeTime Integration Controller & collapsible settings state
  const [teetimeControlsExpanded, setTeetimeControlsExpanded] = React.useState(true);
  const [autoSyncEnabled, setAutoSyncEnabled] = React.useState(false);
  
  // Resolution scaling / DPI state to keep the iframe high-resolution at all size scales
  const [resolutionScale, setResolutionScale] = React.useState<number>(1.5); // Default to high resolution (1.5x crispness)
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const [wrapperSize, setWrapperSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    if (!wrapperRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect) {
          setWrapperSize({
            width: entry.contentRect.width || 0,
            height: entry.contentRect.height || 0
          });
        }
      }
    });
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, []);

  const hasValidDims = wrapperSize.width > 0 && wrapperSize.height > 0;
  
  const iframeStyle: React.CSSProperties = hasValidDims && resolutionScale !== 1
    ? {
        width: `${wrapperSize.width * resolutionScale}px`,
        height: `${wrapperSize.height * resolutionScale}px`,
        transform: `scale(${1 / resolutionScale})`,
        transformOrigin: "top left",
        border: "none",
        backgroundColor: "white",
        position: "absolute",
        top: 0,
        left: 0,
      }
    : {
        width: "100%",
        height: "100%",
        border: "none",
        backgroundColor: "white"
      };

  // Auto Sync schedule modifications into the TeeTime frame if enabled
  React.useEffect(() => {
    if (autoSyncEnabled && currentUrl.includes("teepartytime.github.io/TeeTime")) {
      try {
        const exportData = exportToTeeTime(items);
        const encoded = encodeShareData(exportData);
        if (encoded) {
          const newUrl = `https://teepartytime.github.io/TeeTime/?share=${encoded}`;
          if (currentUrl !== newUrl) {
            setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: newUrl } : o));
            setInputUrl(newUrl);
          }
        }
      } catch (err) {
        console.error("Auto Sync Error:", err);
      }
    }
  }, [items, autoSyncEnabled, currentUrl, obj.id, setKioskObjects]);

  // --- CONNECTED APP STATE 1: GOLF TEE TIMES ---
  const [teeBookings, setTeeBookings] = React.useState<TeeBooking[]>([
    { id: "t-1", time: "07:30 AM", players: ["Tiger Woods", "Fred Couples"], course: "Pinnacle Coast (Par 72)", cart: "Power Double Cart", handicap: "+3", status: "Confirmed" },
    { id: "t-2", time: "08:15 AM", players: ["Phil Mickelson", "John Daly"], course: "Whispering Pines (Par 71)", cart: "Walking + Caddie", handicap: "4", status: "Confirmed" },
    { id: "t-3", time: "09:45 AM", players: ["Wyndham Clark", "Lydia Ko"], course: "Pinnacle Coast (Par 72)", cart: "Electric Trolley", handicap: "2", status: "Confirmed" },
    { id: "t-4", time: "11:15 AM", players: ["Nelly Korda"], course: "Sinking Dunes (9-Hole Par 36)", cart: "Power Single Rider", handicap: "+2", status: "Confirmed" },
  ]);

  // Reservation form keys
  const [bookName, setBookName] = React.useState("");
  const [bookTime, setBookTime] = React.useState("10:30 AM");
  const [bookCourse, setBookCourse] = React.useState("Pinnacle Coast (Par 72)");
  const [bookPlayersCount, setBookPlayersCount] = React.useState("2");
  const [bookCart, setBookCart] = React.useState("Power Double Cart");
  const [bookHandicap, setBookHandicap] = React.useState("12");
  
  // Successful checkout ticket printable pass overlay
  const [activeReceipt, setActiveReceipt] = React.useState<TeeBooking | null>(null);
  const [teeActiveTab, setTeeActiveTab] = React.useState<"reserve" | "roster" | "holes">("reserve");

  // --- CONNECTED APP STATE 2: CHAMPIONSHIP LEADERBOARD ---
  const [leaderboard, setLeaderboard] = React.useState<LeaderboardPlayer[]>([
    { id: "g-1", rank: 1, name: "Scottie Scheffler", score: -8, thru: "F", today: "-5", cheers: 184, roundScores: [4,3,4,3,4,5,4,3,4, 4,4,3,4,4,3,4,4,3] },
    { id: "g-2", rank: 2, name: "Rory McIlroy", score: -6, thru: "16", today: "-4", cheers: 142, roundScores: [4,4,4,3,3,5,4,4,4, 4,3,3,4,5,3,4,0,0] },
    { id: "g-3", rank: 3, name: "Ludvig Åberg", score: -5, thru: "F", today: "-3", cheers: 91, roundScores: [4,4,4,4,4,4,4,3,4, 4,4,3,4,4,3,4,4,4] },
    { id: "g-4", rank: 4, name: "Tiger Woods", score: -2, thru: "14", today: "-2", cheers: 520, roundScores: [4,5,4,3,4,5,4,4,4, 4,4,3,5,4,0,0,0,0] },
    { id: "g-5", rank: 5, name: "Wyndham Clark", score: -1, thru: "12", today: "+1", cheers: 68, roundScores: [5,4,4,3,4,5,4,4,5, 4,4,3,0,0,0,0,0,0] },
    { id: "g-6", rank: 6, name: "Jordan Spieth", score: 0, thru: "F", today: "+2", cheers: 135, roundScores: [4,4,5,4,4,5,4,3,5, 4,4,4,4,4,4,4,4,4] },
  ]);

  const [searchGolferQuery, setSearchGolferQuery] = React.useState("");
  const [newGolferName, setNewGolferName] = React.useState("");
  const [newGolferScore, setNewGolferScore] = React.useState("0");
  const [newGolferThru, setNewGolferThru] = React.useState("F");
  const [selectedDrillGolfer, setSelectedDrillGolfer] = React.useState<LeaderboardPlayer | null>(null);

  // --- CONNECTED APP STATE 3: MEMBER BULLETIN CHAT ---
  const [chatMessages, setChatMessages] = React.useState<ChatMessage[]>([
    { id: "m-1", user: "Starter Dave", role: "Starter Team", text: "Course alert: Hole #4 green is running slightly slower due to manual aeration. Adjust putts accordingly!", time: "11:42 AM" },
    { id: "m-2", user: "Pro Shop", role: "Clubhouse Staff", text: "Premium club polos are 20% off for active broadcast entrants today. Display the whiteboard screen to redeem!", time: "11:38 AM" },
    { id: "m-3", user: "Marshal Steve", role: "Marshal", text: "Weather update: High barometric playability index is forecast for the next 4 hours. No lightning hazards on sonar.", time: "11:05 AM" },
  ]);
  const [chatUser, setChatUser] = React.useState("Golfer Participant");
  const [chatRole, setChatRole] = React.useState("Guest Player");
  const [chatText, setChatText] = React.useState("");

  // Sync internal state if content changes externally
  React.useEffect(() => {
    if (obj.content && obj.content !== history[historyIndex]) {
      setInputUrl(obj.content);
      setHistory(prev => {
        const next = prev.slice(0, historyIndex + 1);
        next.push(obj.content || defaultUrl);
        return next;
      });
      setHistoryIndex(prev => prev + 1);
    }
  }, [obj.content]);

  // Handle detection: app: internal protocols vs searches vs URLs
  const parseInputType = (url: string) => {
    const raw = url.trim();
    if (!raw) return { type: 'empty', url: defaultUrl };
    
    if (raw.startsWith("app:")) {
      return { type: 'app', appName: raw.substring(4), url: raw };
    }

    if (raw.startsWith("search:")) {
      const q = decodeURIComponent(raw.substring(7));
      return { type: 'search', query: q, url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}` };
    }

    const lower = raw.toLowerCase();
    const hasSpaces = raw.includes(" ");
    const hasDot = raw.includes(".");

    if (!lower.startsWith("http://") && !lower.startsWith("https://")) {
      if (hasSpaces || !hasDot) {
        // It's a search terms query
        return { type: 'search', query: raw, url: `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(raw)}` };
      }
      // Standard domain, default to https
      return { type: 'https', url: "https://" + raw };
    }

    if (lower.startsWith("http://")) {
      return { type: 'http', url: raw };
    }

    return { type: 'https', url: raw };
  };

  const sanitizeUrl = (url: string) => {
    const parsed = parseInputType(url);
    if (parsed.type === 'search' && parsed.query) {
      return `search:${encodeURIComponent(parsed.query)}`;
    }
    return parsed.url;
  };

  const navigateTo = (url: string) => {
    const cleanUrl = sanitizeUrl(url);
    setInputUrl(cleanUrl);
    
    setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: cleanUrl } : o));

    const updatedHistory = history.slice(0, historyIndex + 1);
    updatedHistory.push(cleanUrl);
    setHistory(updatedHistory);
    setHistoryIndex(updatedHistory.length - 1);
  };

  const handleGo = () => {
    navigateTo(inputUrl);
  };

  const handleBack = () => {
    if (historyIndex > 0) {
      const idx = historyIndex - 1;
      setHistoryIndex(idx);
      const url = history[idx];
      setInputUrl(url);
      setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: url } : o));
    }
  };

  const handleForward = () => {
    if (historyIndex < history.length - 1) {
      const idx = historyIndex + 1;
      setHistoryIndex(idx);
      const url = history[idx];
      setInputUrl(url);
      setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: url } : o));
    }
  };

  const handleReload = () => {
    setReloadKey(prev => prev + 1);
  };

  const handleHome = () => {
    navigateTo(defaultUrl);
  };

  // Safe external presets that load seamlessly
  const presets = [
    { name: "TeeTime App", url: "https://teepartytime.github.io/TeeTime/?" },
    { name: "Map", url: "https://www.openstreetmap.org/export/embed.html?bbox=-122.43%2C37.76%2C-122.40%2C37.78&layer=mapnik" },
    { name: "Calc", url: "https://www.desmos.com/scientific" },
    { name: "Wiki", url: "https://en.wikipedia.org/wiki/Special:Random" },
    { name: "Space", url: "https://apod.nasa.gov/apod/astropix.html" },
  ];

  // Derive active type and display state
  const currentParsed = parseInputType(currentUrl);
  const displayUrl = currentUrl.startsWith("search:") 
    ? decodeURIComponent(currentUrl.substring(7)) 
    : currentUrl;

  const getProtocolBadge = () => {
    if (currentUrl.startsWith("app:")) {
      return { label: "CLUB APP", bg: "#FEE2E2", text: "#EF103B" };
    }
    if (currentUrl.startsWith("search:")) {
      return { label: "SEARCH", bg: "#FFDCE2", text: "#EF103B" };
    }
    if (currentUrl.startsWith("http://")) {
      return { label: "HTTP", bg: "#E2E8F0", text: "#475569" };
    }
    return { label: "HTTPS", bg: "#DCFCE7", text: "#166534" };
  };

  const badge = getProtocolBadge();

  // --- CUSTOM COMPONENT LOGIC 1: BOOK TEE TIME ---
  const handleCreateTeeBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim()) {
      showAlertNotification?.("✍️ Please provide a golfer name for the booking ticket!");
      return;
    }
    const receipt: TeeBooking = {
      id: `t-${Date.now()}`,
      time: bookTime,
      players: [bookName.trim()],
      course: bookCourse,
      cart: bookCart,
      handicap: bookHandicap,
      status: "Confirmed"
    };

    setTeeBookings(prev => [...prev, receipt]);
    setActiveReceipt(receipt);
    setBookName("");
    showAlertNotification?.(`Reserved ${bookTime} slot for ${bookName}! See pass ticket.`);
  };

  const handleJoinFlight = (bookingId: string, golferName: string) => {
    if (!golferName) {
      const gName = prompt("Enter player name to join flight:");
      if (!gName) return;
      golferName = gName;
    }
    setTeeBookings(prev => prev.map(b => {
      if (b.id === bookingId) {
        if (b.players.length >= 4) {
          showAlertNotification?.("❌ Flight is already full! Maximum of 4 players per tee time group.");
          return b;
        }
        showAlertNotification?.(`Joined ${b.players[0]}'s flight for ${b.time}!`);
        return { ...b, players: [...b.players, golferName] };
      }
      return b;
    }));
  };

  // --- CUSTOM COMPONENT LOGIC 2: LEADERBOARD REGISTER ---
  const handleAddLeaderboardPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGolferName.trim()) return;
    const scoreVal = parseInt(newGolferScore, 10);
    const newG: LeaderboardPlayer = {
      id: `g-${Date.now()}`,
      rank: 1, // calculated dynamically below
      name: newGolferName.trim(),
      score: scoreVal,
      thru: newGolferThru,
      today: scoreVal < 0 ? `${scoreVal}` : scoreVal === 0 ? "E" : `+${scoreVal}`,
      cheers: 12,
      roundScores: Array.from({ length: 18 }, () => 3 + Math.floor(Math.random() * 3))
    };

    setLeaderboard(prev => {
      const updated = [...prev, newG];
      return updated.sort((a, b) => a.score - b.score);
    });

    setNewGolferName("");
    showAlertNotification?.(`Registered ${newGolferName} on the active Championship live board.`);
  };

  const cheerGolfer = (id: string, name: string) => {
    setLeaderboard(prev => prev.map(g => {
      if (g.id === id) {
        return { ...g, cheers: g.cheers + 1 };
      }
      return g;
    }));
    showAlertNotification?.(`❤️ Hype Level +1 for ${name}!`);
  };

  // --- CUSTOM COMPONENT LOGIC 3: CHAT ROOM BULLETINS ---
  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const activeTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const msg: ChatMessage = {
      id: `m-${Date.now()}`,
      user: chatUser.trim() || "Anonymous Player",
      role: chatRole,
      text: chatText.trim(),
      time: activeTime
    };

    setChatMessages(prev => [...prev, msg]);
    setChatText("");
    showAlertNotification?.("💬 Posted bulletin successfully. Broadcast updating...");
  };

  // Sort and apply rankings dynamically to leaderboard state
  const sortedLeaderboard = [...leaderboard].sort((a, b) => a.score - b.score);
  const filteredLeaderboard = sortedLeaderboard.filter(g => 
    g.name.toLowerCase().includes(searchGolferQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full bg-slate-50 select-text overflow-hidden" style={{ borderColor: objColor, fontFamily: objFontFamily }}>
      {/* Mini Address and Search Bar Header */}
      <div className="px-2 py-1.5 bg-slate-100 border-b flex flex-col gap-1 select-none border-slate-200 shrink-0">
        <div className="flex items-center gap-1">
          {/* Nav Controls */}
          <button
            type="button"
            disabled={historyIndex === 0}
            onClick={handleBack}
            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer text-slate-600 transition-colors"
            title="Back"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            disabled={historyIndex >= history.length - 1}
            onClick={handleForward}
            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer text-slate-600 transition-colors"
            title="Forward"
          >
            <ArrowRight className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={handleReload}
            className="p-1 rounded hover:bg-slate-200 text-slate-600 transition-colors"
            title="Reload Webpage"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-700" />
          </button>
          <button
            type="button"
            onClick={handleHome}
            className="p-1 rounded hover:bg-slate-200 text-slate-600 transition-colors"
            title="Go to Home"
          >
            <Home className="w-3.5 h-3.5 text-slate-700" />
          </button>

          {/* Address Line with dynamic protocol icon / badge */}
          <div className="flex-1 flex items-center gap-1.5 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs shadow-inner">
            <span 
              style={{ backgroundColor: badge.bg, color: badge.text }}
              className="text-[8px] font-black tracking-wider px-1.5 py-0.5 rounded shrink-0 select-none"
            >
              {badge.label}
            </span>
            <input
              type="text"
              value={inputUrl.startsWith("search:") ? decodeURIComponent(inputUrl.substring(7)) : inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleGo();
                }
              }}
              onFocus={() => setActiveSelectedObjId(obj.id)}
              className="bg-transparent text-[11px] w-full text-slate-800 focus:outline-none border-none p-0 focus:ring-0 leading-tight py-0.5"
              placeholder="Enter HTTPS link, search words, or app:... (e.g. app:teetime)"
            />
            {inputUrl && (
              <button 
                type="button"
                onClick={() => setInputUrl("")}
                className="text-slate-400 hover:text-slate-600 font-bold px-1 text-[10px]"
                title="Clear address bar"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleGo}
            style={{ backgroundColor: "#EF103B" }}
            className="px-2.5 py-1 text-white rounded text-[10px] font-black hover:opacity-90 transition-opacity cursor-pointer shrink-0"
          >
            GO
          </button>

          <a
            href={currentParsed.type === 'search' ? `https://www.google.com/search?q=${encodeURIComponent(currentParsed.query || "")}` : currentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors shrink-0"
            title="Open website directly in safe regular browser tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Bookmarks, Presets & Safe Search Portals */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 text-[9.5px]">
          <span className="text-[8px] font-black text-[#EF103B] uppercase tracking-wider shrink-0 bg-[#FFF1F2] px-1 py-0.5 rounded border border-[#FECDD3]">Clubhouse Apps:</span>
          
          <button
            type="button"
            onClick={() => navigateTo("app:teetime")}
            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer font-bold shrink-0 text-[10px] ${
              currentUrl === "app:teetime" ? "bg-[#EF103B] text-white" : "bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
            }`}
          >
            Tee Times Booking
          </button>

          <button
            type="button"
            onClick={() => navigateTo("app:leaderboard")}
            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer font-bold shrink-0 text-[10px] ${
              currentUrl === "app:leaderboard" ? "bg-[#EF103B] text-white" : "bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
            }`}
          >
            Leaderboard
          </button>

          <button
            type="button"
            onClick={() => navigateTo("app:timesheet")}
            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer font-bold shrink-0 text-[10px] ${
              currentUrl === "app:timesheet" ? "bg-[#EF103B] text-white" : "bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
            }`}
          >
            Timer Sync
          </button>

          <button
            type="button"
            onClick={() => navigateTo("app:clubchat")}
            className={`px-1.5 py-0.5 rounded transition-all cursor-pointer font-bold shrink-0 text-[10px] ${
              currentUrl === "app:clubchat" ? "bg-[#EF103B] text-white" : "bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
            }`}
          >
            💬 Bulletins Feed
          </button>

          <div className="h-3 w-px bg-slate-300 mx-1 shrink-0" />
          <span className="text-[8px] font-bold text-slate-500 uppercase tracking-wider shrink-0">Websites:</span>
          {presets.map((preset) => {
            const isActive = currentUrl === preset.url;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => navigateTo(preset.url)}
                className={`px-1.5 py-0.5 rounded transition-all cursor-pointer font-bold shrink-0 ${
                  isActive
                    ? "bg-[#EF103B] text-white"
                    : "bg-white hover:bg-slate-200 text-slate-700 border border-slate-200"
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Embedded web output viewports */}
      <div className="flex-1 w-full h-full relative bg-white overflow-hidden flex flex-col">
        
        {/* ==============================================
             APP WORKSPACE - 1: INTERNAL LAUNCHPAD / PORTAL
             ============================================== */}
        {currentParsed.url === "app:launchpad" && (
          <div className="flex-1 overflow-y-auto bg-slate-900 text-white p-4 flex flex-col justify-between scrollbar-thin">
            <div>
              {/* Brand Header */}
              <div className="flex items-center gap-3 border-b border-slate-800 pb-3 mb-4 select-none">
                <span className="text-3xl">🎛️</span>
                <div>
                  <h1 className="text-base font-black tracking-tight text-white uppercase font-sans">Clubhouse Kiosk Portal</h1>
                  <p className="text-[10px] text-zinc-400 font-sans">Integrated board client modules that bypass standard sandboxing blocks.</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {/* Bookings Card */}
                <button
                  type="button"
                  onClick={() => navigateTo("app:teetime")}
                  className="p-3 bg-slate-800/80 hover:bg-slate-800 hover:border-[#EF103B] border border-slate-700 rounded-lg text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
                >
                  <div>
                    <h3 className="text-xs font-black text-[#EF103B] mt-1 group-hover:underline font-sans">TEE RESERVATION FORM</h3>
                    <p className="text-[9px] text-zinc-400 mt-1 line-clamp-2 font-sans leading-normal">Book flight spaces, schedule golf courses, and select electric or single-rider riding carts.</p>
                  </div>
                  <div className="text-[8px] uppercase tracking-widest text-zinc-400 font-mono mt-1.5">Launch Service ➜</div>
                </button>

                {/* Scoreboard Card */}
                <button
                  type="button"
                  onClick={() => navigateTo("app:leaderboard")}
                  className="p-3 bg-slate-800/80 hover:bg-slate-800 hover:border-emerald-500 border border-slate-700 rounded-lg text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
                >
                  <div>
                    <h3 className="text-xs font-black text-emerald-400 mt-1 group-hover:underline font-sans">TOURNAMENT BOARD</h3>
                    <p className="text-[9px] text-zinc-400 mt-1 line-clamp-2 font-sans leading-normal">Display PGA stroke counts. Cast supportive hearts and voter cheering live onto the screen.</p>
                  </div>
                  <div className="text-[8px] uppercase tracking-widest text-zinc-400 font-mono mt-1.5">Launch Service ➜</div>
                </button>

                {/* Scheduler Card */}
                <button
                  type="button"
                  onClick={() => navigateTo("app:timesheet")}
                  className="p-3 bg-slate-800/80 hover:bg-slate-800 hover:border-amber-500 border border-slate-700 rounded-lg text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
                >
                  <div>
                    <h3 className="text-xs font-black text-amber-400 mt-1 group-hover:underline font-sans">LIVE TIMESHEET SYNC</h3>
                    <p className="text-[9px] text-zinc-400 mt-1 line-clamp-2 font-sans leading-normal">Synchronize and match golfer flights with the main active transitions on the board.</p>
                  </div>
                  <div className="text-[8px] uppercase tracking-widest text-zinc-400 font-mono mt-1.5">Launch Service ➜</div>
                </button>

                {/* Community Feed */}
                <button
                  type="button"
                  onClick={() => navigateTo("app:clubchat")}
                  className="p-3 bg-slate-800/80 hover:bg-slate-800 hover:border-indigo-400 border border-slate-700 rounded-lg text-left transition-all group flex flex-col justify-between h-28 cursor-pointer"
                >
                  <div>
                    <h3 className="text-xs font-black text-indigo-400 mt-1 group-hover:underline font-sans">PLAYER BULLETIN CHAT</h3>
                    <p className="text-[9px] text-zinc-400 mt-1 line-clamp-2 font-sans leading-normal">Broadcast instant clubhouse chat updates, weather bulletins, and green speeds.</p>
                  </div>
                  <div className="text-[8px] uppercase tracking-widest text-zinc-400 font-mono mt-1.5">Launch Service ➜</div>
                </button>
              </div>

              {/* Quick Search */}
              <div className="mt-4 bg-slate-800/40 border border-slate-800 p-3 rounded-lg select-none">
                <h4 className="text-[10px] uppercase font-black text-zinc-400 tracking-wider mb-2 font-sans">Live Internet Search Engine Portal:</h4>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Enter keywords to query (e.g. 'Pebble Beach' or 'Masters')..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-xs text-white placeholder-slate-500 outline-none focus:ring-1 focus:ring-[#EF103B]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = (e.target as HTMLInputElement).value;
                        if (val.trim()) navigateTo(`search:${encodeURIComponent(val.trim())}`);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      const input = (e.currentTarget.previousSibling as HTMLInputElement);
                      if (input.value.trim()) navigateTo(`search:${encodeURIComponent(input.value.trim())}`);
                    }}
                    className="bg-[#EF103B] hover:opacity-90 px-3 py-1 rounded text-xs font-bold shrink-0 cursor-pointer text-white"
                  >
                    Search
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-800 pt-2 flex items-center justify-between text-[9px] text-zinc-500 font-mono select-none">
              <span>Time: {currentTimeStr}</span>
              <span>TEE-BB KIOSK SYSTEMS V2.5</span>
            </div>
          </div>
        )}

        {/* ==============================================
             APP WORKSPACE - 2: TEE TIME BOOKING PLANNER
             ============================================== */}
        {currentUrl === "app:teetime" && (
          <div className="flex-1 overflow-hidden flex flex-col bg-slate-50">
            {/* Tab Controller Header */}
            <div className="px-3 bg-white border-b flex items-center justify-between py-1.5 shrink-0 select-none">
              <span className="text-xs font-black text-zinc-800 flex items-center gap-1.5 font-sans">
                TEE TIMINGS MASTER
              </span>
              <div className="flex gap-1">
                {(['reserve', 'roster', 'holes'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setTeeActiveTab(tab)}
                    className={`px-2.5 py-1 text-[10px] font-bold rounded cursor-pointer capitalize border ${
                      teeActiveTab === tab
                        ? "bg-[#EF103B] text-white border-[#EF103B]"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200"
                    }`}
                  >
                    {tab === 'reserve' ? "Book Appointment" : tab === 'roster' ? "Golfer Flights" : "Flyover Guide"}
                  </button>
                ))}
              </div>
            </div>

            {/* Inner view panel */}
            <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
              
              {/* Receipt Ticket overlay if just created */}
              {activeReceipt && (
                <div className="mb-3 bg-white border-2 border-dashed border-[#EF103B] rounded-lg p-3 shadow-sm select-text relative font-sans">
                  <button 
                    type="button" 
                    onClick={() => setActiveReceipt(null)}
                    className="absolute top-1.5 right-1.5 text-slate-400 hover:text-slate-600 font-bold text-xs p-1 cursor-pointer font-sans"
                    title="Dismiss ticket view"
                  >
                    ✕
                  </button>
                  <div className="text-center pb-2 border-b border-slate-200 mb-2 font-sans">
                    <span className="text-[10px] text-white bg-[#EF103B] px-1.5 py-0.5 rounded font-mono uppercase font-black tracking-widest">
                      TEE APPOINTMENT PASS
                    </span>
                    <h4 className="text-xs font-black text-slate-805 mt-1.5 font-sans">BOARDING TICKET</h4>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-700 font-mono">
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Player:</span> {activeReceipt.players[0]}</div>
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Tee Off:</span> {activeReceipt.time}</div>
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Course:</span> {activeReceipt.course}</div>
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Cart Class:</span> {activeReceipt.cart}</div>
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Handicap Index:</span> {activeReceipt.handicap}</div>
                    <div><span className="text-slate-400 uppercase font-bold text-[8px]">Flight ID:</span> {activeReceipt.id.slice(-6).toUpperCase()}</div>
                  </div>

                  <div className="mt-3 border-t border-slate-100 pt-2 flex flex-col items-center select-none font-sans">
                    {/* Retro barcodes */}
                    <span className="font-mono text-zinc-900 text-sm tracking-widest select-none">||||||||||| | || ||| || |||</span>
                    <span className="font-mono text-[8px] text-slate-400 uppercase mt-1">GATEWAY CONFIRMED</span>
                  </div>
                </div>
              )}

              {/* TAB 1: BOOKING FORM */}
              {teeActiveTab === "reserve" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <form onSubmit={handleCreateTeeBooking} className="lg:col-span-7 bg-white p-3 rounded border border-slate-200 flex flex-col gap-2">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest border-b pb-1 font-sans">Flight Planner Form:</h3>
                    
                    <div>
                      <label className="block text-[9px] text-slate-500 uppercase font-black mb-1 font-sans">Lead Golfer Name:</label>
                      <input
                        type="text"
                        required
                        value={bookName}
                        onChange={(e) => setBookName(e.target.value)}
                        placeholder="E.g. Tiger Woods..."
                        className="w-full bg-slate-50 border rounded-xs px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-[#EF103B]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black mb-1 font-sans">Tee Timeslot:</label>
                        <select
                          value={bookTime}
                          onChange={(e) => setBookTime(e.target.value)}
                          className="w-full bg-slate-50 border rounded-xs px-1.5 py-1 text-xs outline-none"
                        >
                          <option value="07:30 AM">07:30 AM</option>
                          <option value="08:15 AM">08:15 AM</option>
                          <option value="09:00 AM">09:00 AM</option>
                          <option value="10:30 AM">10:30 AM</option>
                          <option value="12:15 PM">12:15 PM</option>
                          <option value="02:00 PM">02:00 PM</option>
                          <option value="03:45 PM">03:45 PM</option>
                          <option value="05:15 PM">05:15 PM</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black mb-1">Playing Handicap:</label>
                        <input
                          type="text"
                          value={bookHandicap}
                          onChange={(e) => setBookHandicap(e.target.value)}
                          placeholder="e.g. 12"
                          className="w-full bg-slate-50 border rounded-xs px-2 py-1 text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[9px] text-slate-500 uppercase font-black mb-1">Course Choice:</label>
                      <select
                        value={bookCourse}
                        onChange={(e) => setBookCourse(e.target.value)}
                        className="w-full bg-slate-50 border rounded-xs px-1.5 py-1 text-xs outline-none font-sans"
                      >
                        <option value="Pinnacle Coast (Par 72)">Pinnacle Coast (Par 72) - 18 Holes</option>
                        <option value="Whispering Pines (Par 71)">Whispering Pines (Par 71) - 18 Holes</option>
                        <option value="Sinking Dunes (9-Hole Par 36)">Sinking Dunes (9-Hole Par 36) - 9 Holes</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black mb-1">Power Cart Service:</label>
                        <select
                          value={bookCart}
                          onChange={(e) => setBookCart(e.target.value)}
                          className="w-full bg-slate-50 border rounded-xs px-1.5 py-1 text-xs outline-none font-sans"
                        >
                          <option value="Power Double Cart">Power Double Cart Class</option>
                          <option value="Power Single Rider">Power Individual Rider Cart</option>
                          <option value="Electric Trolley">Electric Push Trolley</option>
                          <option value="Walking + Caddie">Walking with Pro Caddie</option>
                        </select>
                      </div>
                      
                      <div>
                        <label className="block text-[9px] text-slate-500 uppercase font-black mb-1">Group Size:</label>
                        <select
                          value={bookPlayersCount}
                          onChange={(e) => setBookPlayersCount(e.target.value)}
                          className="w-full bg-slate-50 border rounded-xs px-1.5 py-1 text-xs outline-none font-sans"
                        >
                          <option value="1">1 Player (Solo Flight)</option>
                          <option value="2">2 Players (Twosome)</option>
                          <option value="3">3 Players (Threesome)</option>
                          <option value="4">4 Players (Full Flight)</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="mt-1 w-full text-white font-extrabold text-xs py-1.5 rounded cursor-pointer hover:opacity-90 select-none text-center transition-opacity"
                      style={{ backgroundColor: "#EF103B" }}
                    >
                      Confirm Tee Time Reservation ➜
                    </button>
                  </form>

                  {/* Registered overview list right sidebar */}
                  <div className="lg:col-span-5 flex flex-col gap-1.5">
                    <span className="text-[9px] font-black uppercase text-slate-505 tracking-wider select-none">Confirmed Bookings Today:</span>
                    <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-0.5">
                      {teeBookings.map((b) => (
                        <div key={b.id} className="p-2.5 bg-white rounded border border-slate-200 text-[10px] hover:border-slate-300">
                          <div className="flex items-center justify-between select-none">
                            <span className="font-extrabold text-[11px] text-[#EF103B]">{b.time}</span>
                            <span className="px-1 text-[8px] bg-emerald-50 text-emerald-750 font-extrabold rounded border border-emerald-200">CONFIRMED</span>
                          </div>
                          <div className="text-slate-700 mt-1 font-bold">
                            Players: {b.players.join(", ")}
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5 font-mono">
                            {b.course} • {b.cart}
                          </div>
                          {b.players.length < 4 && (
                            <button
                              type="button"
                              onClick={() => {
                                const guest = prompt("Enter guest golfer name:");
                                if (guest) handleJoinFlight(b.id, guest);
                              }}
                              className="mt-1.5 w-full bg-rose-50 hover:bg-rose-100 text-[#EF103B] text-[8px] font-black py-0.5 rounded cursor-pointer border border-rose-100 uppercase text-center"
                            >
                              + Join Flight ({4 - b.players.length} Spaces Left)
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ACTIVE GOLFER ROSTERS */}
              {teeActiveTab === "roster" && (
                <div className="bg-white p-3 rounded border border-slate-200 text-[11px]">
                  <h4 className="font-black text-slate-805 uppercase tracking-widest border-b pb-1 mb-2 font-sans select-none">Club Flight Lineups:</h4>
                  <div className="flex flex-col gap-2">
                    {teeBookings.map((flight) => (
                      <div key={flight.id} className="p-2.5 bg-slate-50 hover:bg-slate-105 rounded border border-slate-200 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 select-none">
                            <span className="font-black text-xs text-[#EF103B]">{flight.time}</span>
                            <span className="text-[9px] font-mono text-slate-500">[{flight.id.slice(-4).toUpperCase()}]</span>
                          </div>
                          <p className="text-[10px] text-slate-700 font-extrabold mt-1 font-sans">
                            Group Gps: <span className="text-zinc-900 font-medium">{flight.players.join(" • ")}</span>
                          </p>
                          <p className="text-[9px] text-slate-400 mt-0.5 select-none">
                            Course: {flight.course} • Handicap: {flight.handicap}
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 items-end shrink-0 select-none">
                          <span className="px-1 text-[8px] bg-red-150 text-rose-800 font-extrabold rounded">
                            {flight.players.length}/4 GOLFERS
                          </span>
                          {flight.players.length < 4 ? (
                            <button
                              type="button"
                              onClick={() => {
                                const name = prompt("Golfer Name:");
                                if (name) handleJoinFlight(flight.id, name);
                              }}
                              className="px-2 py-0.5 bg-white border border-[#EF103B] text-[#EF103B] hover:bg-rose-50 rounded text-[9px] font-black cursor-pointer uppercase transition-colors"
                            >
                              Join Space
                            </button>
                          ) : (
                            <span className="text-[10px] font-black text-zinc-400 italic uppercase">Group Full</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: HOLY HOLES */}
              {teeActiveTab === "holes" && (
                <div className="bg-white p-3 rounded border border-slate-200 text-[11px] flex flex-col gap-2">
                  <h4 className="font-black text-slate-805 uppercase tracking-widest border-b pb-1 mb-1 font-sans select-none">Whispering Sierra Yardage Card:</h4>
                  <div className="grid grid-cols-1 select-none xs:grid-cols-2 md:grid-cols-3 gap-2">
                    {[
                      { hole: 1, par: 4, yards: 384, difficulty: "Moderate - Avoid left bunkers" },
                      { hole: 2, par: 5, yards: 512, difficulty: "Long - Water hazard on right fairway" },
                      { hole: 3, par: 3, yards: 165, difficulty: "Short - Elevated green with crosswinds" },
                      { hole: 4, par: 4, yards: 410, difficulty: "Challenging - Tight dogleg left" },
                      { hole: 5, par: 4, yards: 395, difficulty: "Moderate - Flat putting surface" },
                      { hole: 6, par: 3, yards: 182, difficulty: "Difficult - Deep bunker guarding flag" }
                    ].map((h) => (
                      <div key={h.hole} className="p-2 bg-slate-50 border rounded hover:border-[#EF103B] transition-colors font-mono">
                        <div className="font-bold text-slate-800 text-[11px] border-b pb-0.5">HOLE #{h.hole}</div>
                        <div className="flex items-center justify-between text-[10px] text-[#EF103B] font-extrabold mt-1">
                          <span>PAR {h.par}</span>
                          <span>{h.yards} YDS</span>
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 not-italic font-sans leading-tight">{h.difficulty}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* ==============================================
             APP WORKSPACE - 3: TOURNAMENT LEADERBOARD
             ============================================== */}
        {currentUrl === "app:leaderboard" && (
          <div className="flex-1 overflow-hidden flex flex-col bg-slate-50">
            {/* Header filters */}
            <div className="px-3 bg-white border-b py-2 flex flex-col gap-1.5 shrink-0 select-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-1 font-sans">
                  Tournament Stroke Play Leaderboard
                </span>
                
                {/* Search query box */}
                <input
                  type="text"
                  placeholder="Filter golfers..."
                  value={searchGolferQuery}
                  onChange={(e) => setSearchGolferQuery(e.target.value)}
                  className="bg-slate-105 hover:bg-slate-200 border rounded px-2 py-0.5 text-[10px] outline-none w-28 text-slate-800 focus:ring-1 focus:ring-[#EF103B]"
                />
              </div>

              {/* Roster Add Form */}
              <form onSubmit={handleAddLeaderboardPlayer} className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-1.5 rounded border">
                <span className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest shrink-0 font-sans">Add Golfer:</span>
                <input
                  type="text"
                  placeholder="Player name..."
                  required
                  value={newGolferName}
                  onChange={(e) => setNewGolferName(e.target.value)}
                  className="bg-white border rounded px-1.5 py-0.5 text-[10px] flex-1 outline-none text-slate-800"
                />
                <select
                  value={newGolferScore}
                  onChange={(e) => setNewGolferScore(e.target.value)}
                  className="bg-white border rounded px-1 py-0.5 text-[10px] outline-none text-slate-705"
                  title="Pick Score relation to par"
                >
                  <option value="-8">-8 (Superb)</option>
                  <option value="-5">-5</option>
                  <option value="-3">-3</option>
                  <option value="-1">-1</option>
                  <option value="0">E (Even)</option>
                  <option value="2">+2</option>
                  <option value="4">+4</option>
                </select>
                <input
                  type="text"
                  placeholder="Thru (e.g. F, 14)"
                  value={newGolferThru}
                  onChange={(e) => setNewGolferThru(e.target.value)}
                  className="bg-white border rounded px-1 py-0.5 text-[10px] w-12 outline-none text-center"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 font-extrabold text-white text-[9px] px-2 py-0.5 rounded cursor-pointer uppercase shrink-0"
                >
                  + Add
                </button>
              </form>
            </div>

            {/* List and score Drill-Down split panel */}
            <div className="flex-1 overflow-y-auto p-2.5 scrollbar-thin flex flex-col gap-2">
              
              {/* Detailed Drill-Down box if selected */}
              {selectedDrillGolfer && (
                <div className="p-3 bg-sky-50 border-2 border-[#38BDF8] rounded-lg text-slate-800">
                  <div className="flex items-center justify-between border-b border-sky-200 pb-1.5 mb-2 select-none">
                    <span className="text-xs font-black uppercase text-sky-800 flex items-center gap-1 font-sans">
                      Hole Shot Breakdown: {selectedDrillGolfer.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedDrillGolfer(null)}
                      className="text-sky-600 hover:text-sky-900 font-extrabold text-[9px] px-1 cursor-pointer hover:underline font-sans"
                      title="Close Scorecard"
                    >
                      ✕ CLOSE CARD
                    </button>
                  </div>
                  
                  {/* Golf Score table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-center font-mono text-[9px]">
                      <thead>
                        <tr className="bg-sky-100 text-sky-800 font-black">
                          <th className="px-1 py-0.5">Hole</th>
                          {Array.from({ length: 18 }, (_, idx) => (
                            <th key={idx} className="px-1 py-0.5 border-l border-sky-200">{idx + 1}</th>
                          ))}
                          <th className="px-1.5 py-0.5 border-l border-sky-200">Tot</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-white font-bold border-t border-sky-100">
                          <td className="px-1 py-1 font-bold bg-sky-50 text-slate-500">Par</td>
                          {Array.from({ length: 18 }, (_, idx) => (
                            <td key={idx} className="px-1 py-1 border-l border-sky-100 text-slate-400">4</td>
                          ))}
                          <td className="px-1.5 py-1 border-l border-sky-100 font-black bg-slate-100">72</td>
                        </tr>
                        <tr className="bg-slate-50 font-black border-t border-sky-100">
                          <td className="px-1 py-1 font-black bg-sky-100 text-sky-900">Shots</td>
                          {selectedDrillGolfer.roundScores.map((score, sIdx) => {
                            const isUnder = score < 4 && score > 0;
                            const isOver = score > 4;
                            return (
                              <td 
                                key={sIdx} 
                                className={`px-1 py-1 border-l border-sky-100 ${
                                  score === 0 ? "text-slate-300 font-normal" : 
                                  isUnder ? "text-red-650 bg-red-50" : 
                                  isOver ? "text-slate-800 bg-slate-100" : 
                                  "text-slate-600"
                                }`}
                              >
                                {score === 0 ? "-" : score}
                              </td>
                            );
                          })}
                          <td className="px-1.5 py-1 border-l border-sky-200 font-black bg-sky-200 text-sky-950">
                            {selectedDrillGolfer.roundScores.reduce((a, b) => a + (b || 4), 0)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[8px] text-sky-600 mt-1.5 italic font-sans select-none">Click individual golfers in the leaderboard below at any point to inspect scorecard analytics.</p>
                </div>
              )}

              {/* Leaderboard Table Grid */}
              <div className="bg-white border border-slate-200 rounded overflow-hidden shadow-2xs">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-black border-b select-none text-[10px]">
                      <th className="px-2.5 py-1.5 text-center">Rk</th>
                      <th className="px-2.5 py-1.5">Golfer Pro</th>
                      <th className="px-2.5 py-1.5 text-center">Score</th>
                      <th className="px-2.5 py-1.5 text-center">Thru</th>
                      <th className="px-2.5 py-1.5 text-center">Today</th>
                      <th className="px-2.5 py-1.5 text-center">Support Hype</th>
                      <th className="px-2.5 py-1.5 text-right">Casting Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeaderboard.map((item, index) => {
                      const displayScore = item.score < 0 ? `${item.score}` : item.score === 0 ? "E" : `+${item.score}`;
                      const isWinning = index === 0 && item.score < 0;
                      return (
                        <tr 
                          key={item.id} 
                          className={`hover:bg-slate-50 border-t border-slate-105 ${isWinning ? "bg-amber-50/40 font-bold" : ""}`}
                        >
                          <td className="px-2.5 py-2 font-black text-slate-500 font-mono text-center select-none">
                            {isWinning ? "👑 1" : index + 1}
                          </td>
                          <td className="px-2.5 py-2">
                            <button
                              type="button"
                              onClick={() => setSelectedDrillGolfer(item)}
                              className="font-bold text-slate-800 hover:text-[#EF103B] hover:underline cursor-pointer text-left font-sans"
                            >
                              {item.name}
                            </button>
                          </td>
                          <td className={`px-2.5 py-2 font-black font-mono text-center text-xs ${item.score < 0 ? "text-red-650" : item.score === 0 ? "text-slate-900" : "text-slate-520"}`}>
                            {displayScore}
                          </td>
                          <td className="px-2.5 py-2 text-center text-slate-550 font-mono">{item.thru}</td>
                          <td className="px-2.5 py-2 text-center font-mono">{item.today}</td>
                          <td className="px-2.5 py-2 text-center select-none">
                            <span className="px-1.5 py-0.5 rounded bg-pink-50 text-pink-700 font-extrabold text-[9.5px] border border-pink-100">
                              ❤️ {item.cheers} Hype
                            </span>
                          </td>
                          <td className="px-2.5 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => cheerGolfer(item.id, item.name)}
                              className="px-2 py-0.5 bg-rose-50 hover:bg-rose-100 text-[#EF103B] rounded text-[9.5px] font-black cursor-pointer border border-rose-100 uppercase transition-colors"
                            >
                              ❤️ Cheer
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredLeaderboard.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-center py-4 text-slate-400 font-mono italic select-none">
                          No players match the search string filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        )}

        {/* ==============================================
             APP WORKSPACE - 4: TIMESHEET TIMER SYNC
             ============================================== */}
        {currentUrl === "app:timesheet" && (
          <div className="flex-1 overflow-y-auto p-3 bg-slate-950 text-slate-100 font-mono text-[11px] scrollbar-thin">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3 select-none">
              <span className="font-extrabold text-[11px] text-amber-400 uppercase tracking-widest flex items-center gap-1 font-mono">
                DUAL TIMESHEET HARMONIC SYNCHRONIZATION
              </span>
              <span className="px-1.5 py-0.5 rounded text-[8px] bg-amber-950 text-amber-400 font-bold select-none border border-amber-905 animate-pulse">
                RE-SYNC LIVE
              </span>
            </div>

            {/* Diagnostics Stats Grid */}
            <div className="grid grid-cols-2 gap-2 mb-3 select-none">
              <div className="p-2 bg-slate-900 border border-slate-800 rounded">
                <span className="text-[8px] text-slate-500 uppercase font-bold">Terminal Clock</span>
                <p className="text-xs font-black text-white mt-0.5">{currentTimeStr}</p>
              </div>
              <div className="p-2 bg-slate-900 border border-slate-800 rounded">
                <span className="text-[8px] text-slate-500 uppercase font-bold font-mono">Course Ticker Status</span>
                <p className="text-xs font-black text-amber-400 mt-0.5 uppercase">
                  {currentPeriod ? "TEES ACTIVE" : currentTransition ? "TRANSITING RANGE" : "OFF-PLAY"}
                </p>
              </div>
            </div>

            {/* Active Period Card */}
            <div className="p-3 bg-slate-900 border-2 border-amber-500/80 rounded-lg mb-3">
              <span className="text-[8px] text-amber-500 uppercase font-black tracking-widest font-mono select-none">ACTIVE TIMESLOT INTERVAL</span>
              <h3 className="text-xs font-extrabold text-white mt-1 border-b border-slate-800 pb-1.5 font-mono">
                {currentPeriod ? currentPeriod.name : currentTransition ? `TRANSITION: ${currentTransition.name || "Warmup Interval"}` : "Kiosk Idle / Block Pending"}
              </h3>
              
              {currentPeriod && currentPeriod.subTimers && currentPeriod.subTimers.length > 0 && (
                <div className="mt-2 text-slate-400 flex flex-col gap-1 text-[10px]">
                  <span className="text-[8px] uppercase font-black text-slate-500 select-none">Group Sub-Timings:</span>
                  {currentPeriod.subTimers.map((sub, sIdx) => {
                    return (
                      <div key={sub.id} className="flex items-center justify-between bg-slate-900 p-1.5 border border-slate-800 rounded">
                        <span>Flight {sIdx + 1}: {sub.name}</span>
                        <span className="font-extrabold text-amber-400">{sub.duration} min</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between text-[9px] text-slate-500 select-none">
                <span>Next on Course: {nextItemName || "No scheduled golfers"}</span>
                <span>Remaining: {Math.floor(periodRemainingSeconds / 60)}m {periodRemainingSeconds % 60}s</span>
              </div>
            </div>

            {/* Whole Timetable Overview */}
            <div className="bg-slate-900 border border-slate-800 rounded overflow-hidden">
              <div className="bg-slate-800 p-1.5 text-[9.5px] text-slate-300 font-extrabold select-none border-b border-slate-800 uppercase">
                Broadcast Calendar Timetable Rows:
              </div>
              <div className="flex flex-col max-h-[160px] overflow-y-auto">
                {items.length > 0 ? (
                  items.map((item, index) => {
                    const isActive = index === activeIdx;
                    return (
                      <div 
                        key={item.id} 
                        className={`p-2 border-b border-slate-950 flex items-center justify-between ${
                          isActive ? "bg-amber-950/40 border-l-2 border-amber-500" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className={isActive ? "text-amber-400 font-extrabold" : "text-slate-400"}>
                              Block #{index + 1}: {item.name || (item.type === 'transition' ? "Custom Transition" : "Period Block")}
                            </span>
                            {isActive && <span className="text-[8px] font-black px-1.5 py-0.5 bg-amber-500 text-slate-950 rounded animate-pulse">LIVE CAST</span>}
                          </div>
                          {item.subtitle && <p className="text-[9.5px] text-slate-550 mt-0.5 font-sans leading-tight line-clamp-1">{item.subtitle}</p>}
                        </div>
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold select-none font-mono">
                          {item.type}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-3 text-center text-slate-605 italic select-none">
                    No items found on the schedule board. Connect Spreadsheet rows first!
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==============================================
             APP WORKSPACE - 5: MEMBER BULLETINS CHAT ROOM
             ============================================== */}
        {currentUrl === "app:clubchat" && (
          <div className="flex-1 overflow-hidden flex flex-col bg-slate-100">
            {/* Header info */}
            <div className="px-3 bg-white border-b py-1.5 flex items-center justify-between select-none shrink-0 border-slate-200">
              <span className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-1 font-sans">
                💬 Player & Marshall Announcement Stream
              </span>
              <span className="px-1.5 pt-0.5 pb-1 rounded text-[8px] bg-[#EF103B]/10 text-[#EF103B] font-bold select-none border border-[#EF103B]/20 uppercase font-sans">
                Casting Stream Active
              </span>
            </div>

            {/* Scrollable messages viewport */}
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5 scrollbar-thin">
              {chatMessages.map((msg) => {
                const isStaff = msg.role.toLowerCase().includes("staff") || msg.role.toLowerCase().includes("starter") || msg.role.toLowerCase().includes("marshal");
                return (
                  <div key={msg.id} className="flex flex-col group">
                    <div className="flex items-baseline gap-1.5 justify-start mb-0.5 select-none">
                      <span className="font-extrabold text-[11px] text-slate-800 font-sans">{msg.user}</span>
                      <span className={`text-[8px] px-1 py-0.5 font-bold rounded border uppercase ${
                        isStaff 
                          ? "bg-slate-900 border-slate-900 text-white" 
                          : "bg-emerald-50 border-emerald-200 text-emerald-800"
                      }`}>
                        {msg.role}
                      </span>
                      <span className="text-[8px] text-slate-405 font-mono">{msg.time}</span>
                    </div>
                    <div className={`p-2.5 rounded-lg text-[10.5px] select-text max-w-[90%] leading-relaxed ${
                      isStaff 
                        ? "bg-slate-900 text-white border-l-2 border-[#EF103B] font-sans" 
                        : "bg-white border border-slate-200 text-slate-800 font-sans"
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Form Input Footer */}
            <form onSubmit={handleSendChatMessage} className="p-2.5 bg-white border-t border-slate-200 flex flex-col gap-1.5 shrink-0 select-none">
              <div className="flex items-center gap-2">
                <input 
                  type="text"
                  placeholder="Your handle..."
                  value={chatUser}
                  onChange={(e) => setChatUser(e.target.value)}
                  className="bg-slate-50 border border-slate-250 rounded px-2 py-0.5 text-[10px] w-28 outline-none text-slate-800 font-bold"
                />
                
                <select
                  value={chatRole}
                  onChange={(e) => setChatRole(e.target.value)}
                  className="bg-slate-50 border border-slate-250 rounded px-1.5 py-0.5 text-[10px] w-32 outline-none text-slate-700 font-bold font-sans"
                  title="Choose Clubhouse Role"
                >
                  <option value="Guest Player">Guest Player</option>
                  <option value="Club Member">Club Member</option>
                  <option value="Clubhouse Staff">Pro Shop Staff</option>
                  <option value="Starter Team">Starter Team</option>
                  <option value="Yard Maintenance">Yard Maint</option>
                </select>

                <p className="text-[8px] font-mono text-zinc-400 italic grow text-right select-none">Casting live feedback</p>
              </div>

              <div className="flex gap-1.5">
                <textarea
                  placeholder="Post comment, speed alerts or group status notices..."
                  required
                  rows={1}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  className="bg-slate-50 border border-slate-250 rounded px-2.5 py-1 text-xs text-slate-800 focus:outline-none w-full outline-none focus:ring-1 focus:ring-[#EF103B] resize-none leading-normal h-8"
                />
                <button
                  type="submit"
                  className="bg-slate-900 hover:bg-slate-850 px-4 py-1.5 rounded text-white font-black text-xs shrink-0 cursor-pointer transition-colors flex items-center justify-center uppercase font-sans border-none"
                >
                  Send
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ==============================================
             STD WORKSPACE - 5: EXTERNAL WEBSITE / IFRAME
             ============================================== */}
        {currentParsed.type !== 'app' && (
          <div className="flex-1 w-full h-full relative bg-slate-100 flex flex-col">
            
            {/* If search query mode is enabled, display beautiful customized search landing widget */}
            {currentParsed.type === 'search' && (
              <div className="p-3 bg-white border-b flex flex-col gap-2 shrink-0 select-none">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[9px] uppercase font-black text-slate-400 tracking-wider">Search Query:</span>
                    <h4 className="text-sm font-bold text-[#EF103B] truncate max-w-[280px]">"{currentParsed.query}"</h4>
                  </div>
                  <span className="text-[10px] text-slate-500 font-mono italic">Wikipedia Search loaded below</span>
                </div>

                {/* Quick outbound search portals for search engines because Google prevents embedding inside iframes */}
                <div className="grid grid-cols-2 xs:grid-cols-4 gap-1.5 mt-0.5">
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(currentParsed.query || "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded text-center text-[10px] font-bold text-blue-700 flex items-center justify-center gap-1 transition-all"
                    title="Search term directly on Google"
                  >
                    🔵 Open in Google
                  </a>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(currentParsed.query || "")}&tbm=isch`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-pink-50 hover:bg-pink-100 border border-pink-200 rounded text-center text-[10px] font-bold text-pink-700 flex items-center justify-center gap-1 transition-all"
                    title="Search images directly on Google Images"
                  >
                    📸 Google Images
                  </a>
                  <a
                    href={`https://duckduckgo.com/?q=${encodeURIComponent(currentParsed.query || "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded text-center text-[10px] font-bold text-amber-700 flex items-center justify-center gap-1 transition-all"
                    title="Search term directly on DuckDuckGo safely"
                  >
                    🦆 DuckDuckGo
                  </a>
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(currentParsed.query || "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded text-center text-[10px] font-bold text-red-700 flex items-center justify-center gap-1 transition-all"
                    title="Search Videos directly on YouTube"
                  >
                    YouTube
                  </a>
                </div>
              </div>
            )}

            {/* COLLAPSIBLE TEETIME WEB APP SETTINGS & INTEGRATION PANEL */}
            {currentUrl.includes("teepartytime.github.io/TeeTime") && (
              <div style={{ borderBottomColor: "#EF103B", backgroundColor: "#FFF5F6" }} className="p-3 border-b flex flex-col gap-2 shrink-0 select-none font-sans">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2">
                    <div>
                      <h4 className="text-[11px] font-black text-[#EF103B] uppercase tracking-wider">
                        TeeTime Integration Controls
                      </h4>
                      <p className="text-[9.5px] text-slate-500 leading-tight">
                        Synchronize your schedule directly with the interactive TeeTime App.
                      </p>
                    </div>
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => setTeetimeControlsExpanded(!teetimeControlsExpanded)}
                    style={{ color: "#EF103B", borderColor: "#EF103B" }}
                    className="px-2 py-1 rounded bg-white hover:bg-[#FFEBF0] border text-[9.5px] font-black tracking-wide transition-all cursor-pointer flex items-center gap-1 shrink-0 font-sans"
                  >
                    <span>{teetimeControlsExpanded ? "Collapse Controller ▴" : "Settings Panel ▾"}</span>
                  </button>
                </div>

                {teetimeControlsExpanded && (
                  <div className="mt-1.5 p-2.5 bg-white border border-[#FECDD3] rounded-lg space-y-2.5 shadow-2xs font-sans">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                      
                      {/* Left Block: Synchronizers */}
                      <div className="space-y-1.5">
                        <span className="text-[8.5px] text-slate-400 font-extrabold uppercase tracking-widest block leading-none">
                          🔄 Timetable Synchronization
                        </span>
                        
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const exportData = exportToTeeTime(items);
                                const encoded = encodeShareData(exportData);
                                if (encoded) {
                                  const newUrl = `https://teepartytime.github.io/TeeTime/?share=${encoded}`;
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: newUrl } : o));
                                  setInputUrl(newUrl);
                                  showAlertNotification?.("🎉 Current Kiosk schedule injected & synchronized successfully into the TeeTime Board!");
                                } else {
                                  showAlertNotification?.("⚠️ Schedule is currently empty. Please add items to synchronize.");
                                }
                              } catch (err) {
                                console.error("Sync injection error:", err);
                                showAlertNotification?.("❌ Synchronization injection failed.");
                              }
                            }}
                            style={{ backgroundColor: "#EF103B" }}
                            className="px-2.5 py-1.5 rounded-md text-white font-black text-[10px] hover:opacity-90 transition-all cursor-pointer flex items-center gap-1 shadow-3xs font-sans border-none"
                            title="Convert current schedule of bell-timers into TeeTime's compatible state and load inside the iframe!"
                          >
                            <span>Inject/Sync Schedule</span>
                          </button>

                          <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] font-bold text-slate-600 hover:text-slate-800 select-none">
                            <input
                              type="checkbox"
                              checked={autoSyncEnabled}
                              onChange={(e) => {
                                setAutoSyncEnabled(e.target.checked);
                                if (e.target.checked) {
                                  showAlertNotification?.("🔄 Auto-Sync enabled! Spreadsheet modifications will instantly update TeeTime card.");
                                } else {
                                  showAlertNotification?.("⏸ Auto-Sync disabled.");
                                }
                              }}
                              className="w-3.5 h-3.5 accent-[#EF103B] rounded border-slate-350 pointer-events-auto cursor-pointer"
                            />
                            <span>Auto-Sync Real-Time</span>
                          </label>
                        </div>
                      </div>

                      {/* Right Block: Share Utilities */}
                      <div className="space-y-1.5">
                        <span className="text-[8.5px] text-slate-400 font-extrabold uppercase tracking-widest block leading-none">
                          🚀 Share and Export Options
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                const exportData = exportToTeeTime(items);
                                const encoded = encodeShareData(exportData);
                                const outUrl = encoded 
                                  ? `https://teepartytime.github.io/TeeTime/?share=${encoded}`
                                  : `https://teepartytime.github.io/TeeTime/?`;
                                navigator.clipboard.writeText(outUrl)
                                  .then(() => {
                                    showAlertNotification?.("📋 TeeTime Shareable URL copied to clipboard!");
                                  })
                                  .catch(() => {
                                    prompt("Copy this TeeTime Share Link:", outUrl);
                                  });
                              } catch (e) {
                                console.error(e);
                              }
                            }}
                            className="bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 px-2 py-1 rounded font-bold text-[9.5px] flex items-center gap-1 cursor-pointer transition-colors font-sans"
                            title="Copy the custom URL to open directly in any external browser"
                          >
                            <span>📋 Copy Share Link</span>
                          </button>

                          <a
                            href={
                              (() => {
                                try {
                                  const exportData = exportToTeeTime(items);
                                  const encoded = encodeShareData(exportData);
                                  return encoded 
                                    ? `https://teepartytime.github.io/TeeTime/?share=${encoded}`
                                    : `https://teepartytime.github.io/TeeTime/?`;
                                } catch {
                                  return `https://teepartytime.github.io/TeeTime/?`;
                                }
                              })()
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-slate-900 hover:bg-black text-white px-2 py-1 rounded font-bold text-[9.5px] flex items-center gap-1 transition-colors pointer-events-auto font-sans text-center decoration-none"
                            title="Open the full synchronized TeeTime webpage in a separate browser tab"
                          >
                            <span>Launch Direct Tab ↗</span>
                          </a>
                        </div>
                      </div>

                    </div>
                    
                    {/* Resolution Scale Selection Grid */}
                    <div className="border-t border-slate-100 pt-2 flex flex-col gap-1">
                      <span className="text-[8.5px] text-slate-400 font-extrabold uppercase tracking-widest block leading-none">
                        📺 High Resolution / Viewport Scaling
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] text-slate-500 font-medium font-sans">DPI Viewport Zoom:</span>
                        <select
                          value={resolutionScale}
                          onChange={(e) => {
                            const newScale = parseFloat(e.target.value);
                            setResolutionScale(newScale);
                            showAlertNotification?.(`📺 Resolution viewport scaled to ${Math.round(newScale * 100)}%!`);
                          }}
                          className="bg-slate-50 border border-slate-200 hover:bg-slate-100 px-2 py-1 rounded text-slate-700 font-bold text-[9.5px] outline-none cursor-pointer font-sans"
                          title="Increases internal render resolution context of the web page to maintain sharp desktop layouts at any card size percentage!"
                        >
                          <option value="1">100% (Native / Fits container)</option>
                          <option value="1.25">125% (Slightly crisper view)</option>
                          <option value="1.5">150% (Recommended HD Desktop View)</option>
                          <option value="1.75">175% (Crisper details view)</option>
                          <option value="2">200% (Retina-HD Desktop View)</option>
                          <option value="2.5">250% (Ultra High-DPI Desktop View)</option>
                          <option value="3">300% (Micro-OLED High Resolution)</option>
                        </select>
                        <span className="text-[9px] text-slate-400 font-medium">
                          (Recommended 150%-200% prevents layout squishing during resizing)
                        </span>
                      </div>
                    </div>

                    <div className="text-[8px] text-slate-400 font-medium italic border-t border-slate-100 pt-1.5">
                      Tip: Open this object full-screen or toggle Zoom controls to arrange your classroom workflow.
                    </div>
                  </div>
                )}
              </div>
            )}

            <div ref={wrapperRef} className="flex-1 relative w-full h-full bg-slate-100 overflow-hidden">
              <iframe
                key={`${obj.id}-iframe-${reloadKey}-${currentParsed.url}`}
                src={currentParsed.url}
                style={iframeStyle}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                allow="geolocation; microphone; camera; midi; encrypted-media"
                title={`Browser Frame - ${displayUrl}`}
              />

              {/* Fallback secure helper banner */}
              <div className="absolute right-2 bottom-2 z-45 bg-slate-900/90 backdrop-blur-xs text-white text-[9px] px-1.5 py-1 rounded shadow-md pointer-events-auto select-none flex items-center gap-1 border border-slate-700">
                <span>External site?</span>
                <a 
                  href={currentParsed.url} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="underline text-[#FF8DA1] font-bold hover:text-white"
                >
                  Open Direct Tab
                </a>
              </div>

              {/* Covering layer when dragging/resizing so gestures are kept on canvas */}
              {isCovered && (
                <div className="absolute inset-0 bg-transparent z-50 cursor-move" />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mini status bar footer */}
      <div className="px-2 py-0.5 bg-slate-100 border-t flex items-center justify-between text-[8px] font-mono select-none text-slate-500 border-slate-200">
        <span className="truncate max-w-[65%]">
          Active: {currentParsed.type === 'app' ? `Clubhouse ${currentParsed.appName.toUpperCase()} Client App` : currentParsed.type === 'search' ? `Wikipedia Live Search & External Links` : currentParsed.url}
        </span>
        <span className="shrink-0 uppercase font-black text-[#EF103B]">HYPERLINK BROWSER</span>
      </div>
    </div>
  );
};

interface ActiveTimerViewProps {
  currentPeriod: Period | null;
  currentTransition: Transition | null;
  nextItemName: string | null;
  currentTimeStr: string;
  activeSubTimer: SubTimer | null;
  activeSubTimerIdx: number;
  subTimerElapsedSeconds: number;
  subTimerRemainingSeconds: number;
  periodElapsedSeconds: number;
  periodRemainingSeconds: number;
  isScheduleRunning: boolean;
  onSubTimerClick: (subTimer: SubTimer, mode: "edit" | "view") => void;
  // Diagnostics
  isSimulated: boolean;
  setIsSimulated: (sim: boolean) => void;
  simulatedTimeOffset: number;
  setSimulatedTimeOffset: (offset: number) => void;
  timeSpeed: number;
  setTimeSpeed: (speed: number) => void;
  currentTimeInSeconds: number;

  // New Kiosk custom properties
  items: ScheduleItem[];
  activeIdx: number;
  scheduleBounds: { id: string; type: string; start: number; end: number }[];
  activeDate: Date;

  // Dual timing mode parameters
  timingMode: "wall-clock" | "stopwatch";
  setTimingMode: (mode: "wall-clock" | "stopwatch") => void;
  stopwatchIsPlaying: boolean;
  setStopwatchIsPlaying: (play: boolean) => void;
  onAdvanceStopwatch: () => void;
  onRegressStopwatch: () => void;
  onResetStopwatch: () => void;

  // Speech synthesis options
  ttsEnabled: boolean;
  setTtsEnabled: (enabled: boolean) => void;
  ttsSpeechRate: number;
  setTtsSpeechRate: (rate: number) => void;
  ttsVoiceURI: string;
  setTtsVoiceURI: (uri: string) => void;
  alarmsEnabled: boolean;
  setAlarmsEnabled: (enabled: boolean) => void;
  rainbowAlarmEnabled: boolean;
  setRainbowAlarmEnabled: (enabled: boolean) => void;
  alarmTriggerMode: 'all' | 'period_only';
  setAlarmTriggerMode: (val: 'all' | 'period_only') => void;
  setItems: React.Dispatch<React.SetStateAction<ScheduleItem[]>>;

  // Custom Logo props
  customLogo: CustomLogo | null;
  setCustomLogo: (logo: CustomLogo | null) => void;

  // Glitch Photomosh optional props
  isGlitched?: boolean;
  setIsGlitched?: (isGl: boolean) => void;
  glitchEffects?: string[];
  onRandomGlitch?: () => void;

  // Brand management props
  brandTitle: string;
  setBrandTitle: (title: string) => void;
  brandSubtitle: string;
  setBrandSubtitle: (subtitle: string) => void;
  isEditingBrand: boolean;
  setIsEditingBrand: (val: boolean) => void;
  tempBrandTitle: string;
  setTempBrandTitle: (title: string) => void;
  tempBrandSubtitle: string;
  setTempBrandSubtitle: (subtitle: string) => void;
  onShareSchedule: () => void;
  onResetToDefault: () => void;
}

export default function ActiveTimerView({
  currentPeriod,
  currentTransition,
  nextItemName,
  currentTimeStr,
  activeSubTimer,
  activeSubTimerIdx,
  subTimerElapsedSeconds,
  subTimerRemainingSeconds,
  periodElapsedSeconds,
  periodRemainingSeconds,
  isScheduleRunning,
  onSubTimerClick,
  isSimulated,
  setIsSimulated,
  simulatedTimeOffset,
  setSimulatedTimeOffset,
  timeSpeed,
  setTimeSpeed,
  currentTimeInSeconds,

  // New Kiosk properties
  items,
  activeIdx,
  scheduleBounds,
  activeDate,

  timingMode,
  setTimingMode,
  stopwatchIsPlaying,
  setStopwatchIsPlaying,
  onAdvanceStopwatch,
  onRegressStopwatch,
  onResetStopwatch,

  ttsEnabled,
  setTtsEnabled,
  ttsSpeechRate,
  setTtsSpeechRate,
  ttsVoiceURI,
  setTtsVoiceURI,
  alarmsEnabled,
  setAlarmsEnabled,
  rainbowAlarmEnabled,
  setRainbowAlarmEnabled,
  alarmTriggerMode,
  setAlarmTriggerMode,
  setItems,

  customLogo,
  setCustomLogo,

  isGlitched = false,
  setIsGlitched,
  glitchEffects = [],
  onRandomGlitch,

  // Brand management props
  brandTitle,
  setBrandTitle,
  brandSubtitle,
  setBrandSubtitle,
  isEditingBrand,
  setIsEditingBrand,
  tempBrandTitle,
  setTempBrandTitle,
  tempBrandSubtitle,
  setTempBrandSubtitle,
  onShareSchedule,
  onResetToDefault,
}: ActiveTimerViewProps) {
  // Local state representing custom schedule edits in spreadsheet
  const [draftItems, setDraftItems] = React.useState<ScheduleItem[]>(() => items);
  const [isSpeechSaved, setIsSpeechSaved] = React.useState<boolean>(false);

  React.useEffect(() => {
    setDraftItems(items);
  }, [items]);

  const speechScriptsDirty = React.useMemo(() => {
    return JSON.stringify(draftItems) !== JSON.stringify(items);
  }, [draftItems, items]);

  const handleSaveSpeechScripts = () => {
    setItems(draftItems);
    setIsSpeechSaved(true);
    setTimeout(() => {
      setIsSpeechSaved(false);
    }, 4000);
  };

  const handleResetSpeechScripts = () => {
    setDraftItems(items);
  };

  // Persistent font size states
  const [outerLabelSize, setOuterLabelSize] = React.useState<number>(() => {
    try {
      const v =
        typeof window !== "undefined"
          ? localStorage.getItem("bell_schedule_outer_label_size_v3")
          : null;
      return v ? parseInt(v, 10) : 9;
    } catch {
      return 9;
    }
  });

  const [countdownSize, setCountdownSize] = React.useState<number>(() => {
    try {
      const v =
        typeof window !== "undefined"
          ? localStorage.getItem("bell_schedule_countdown_size_v3")
          : null;
      return v ? parseInt(v, 10) : 22;
    } catch {
      return 22;
    }
  });

  // Collapsed Billboard/Kiosk Mode States & Persistence
  const [isCollapsed, setIsCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("bell_schedule_view_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [isFullscreen, setIsFullscreen] = React.useState<boolean>(false);
  const [revealFullscreenControls, setRevealFullscreenControls] = React.useState<boolean>(false);
  const fullscreenTimeoutRef = React.useRef<any>(null);

  const handleFullscreenInteraction = React.useCallback(() => {
    if (!isFullscreen) return;
    setRevealFullscreenControls(true);
    if (fullscreenTimeoutRef.current) {
      clearTimeout(fullscreenTimeoutRef.current);
    }
    fullscreenTimeoutRef.current = setTimeout(() => {
      setRevealFullscreenControls(false);
    }, 4000); // Hide controls after 4 seconds of stillness
  }, [isFullscreen]);

  React.useEffect(() => {
    if (isFullscreen) {
      setRevealFullscreenControls(true);
      if (fullscreenTimeoutRef.current) {
        clearTimeout(fullscreenTimeoutRef.current);
      }
      fullscreenTimeoutRef.current = setTimeout(() => {
        setRevealFullscreenControls(false);
      }, 4000);
    } else {
      setRevealFullscreenControls(false);
      if (fullscreenTimeoutRef.current) {
        clearTimeout(fullscreenTimeoutRef.current);
      }
    }
    return () => {
      if (fullscreenTimeoutRef.current) {
        clearTimeout(fullscreenTimeoutRef.current);
      }
    };
  }, [isFullscreen]);

  const [circularTimerScale, setCircularTimerScale] = React.useState<number>(100);
  const [isDecluttered, setIsDecluttered] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("bell_schedule_view_decluttered") === "true";
    } catch {
      return false;
    }
  });

  const [isDiagnosticsDecluttered, setIsDiagnosticsDecluttered] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("bell_schedule_view_diag_decluttered") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleDeclutter = () => {
    setIsDecluttered(prev => {
      const nextVal = !prev;
      try {
        localStorage.setItem("bell_schedule_view_decluttered", String(nextVal));
      } catch {}
      return nextVal;
    });
  };

  const handleToggleDiagnosticsDeclutter = () => {
    setIsDiagnosticsDecluttered(prev => {
      const nextVal = !prev;
      try {
        localStorage.setItem("bell_schedule_view_diag_decluttered", String(nextVal));
      } catch {}
      return nextVal;
    });
  };

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (!active) {
        setCircularTimerScale(100);
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = () => {
    const element = document.getElementById("active-session-bell-card");
    if (!element) return;
    if (!document.fullscreenElement) {
      element.requestFullscreen().catch((err) => {
        console.error("Error attempting to enable fullscreen:", err);
      });
    } else {
      document.exitFullscreen();
    }
  };

  const [showConfigPanel, setShowConfigPanel] = React.useState<boolean>(() => {
    try {
      return (
        localStorage.getItem("bell_schedule_show_config_panel") !== "false"
      );
    } catch {
      return true;
    }
  });

  const [collapsedSectionColor, setCollapsedSectionColor] =
    React.useState<string>(() => {
      try {
        return (
          localStorage.getItem("bell_schedule_collapsed_section_color") ||
          "#4f46e5"
        );
      } catch {
        return "#4f46e5";
      }
    });

  const [collapsedSectionSize, setCollapsedSectionSize] =
    React.useState<number>(() => {
      try {
        const saved = localStorage.getItem(
          "bell_schedule_collapsed_section_size_v3",
        );
        return saved ? parseInt(saved, 10) : 48;
      } catch {
        return 48;
      }
    });

  // --- TESTING & DIAGNOSTICS CONTROL STATE ---
  const [testingDiagnosticsEnabled, setTestingDiagnosticsEnabled] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("bell_schedule_testing_diagnostics_enabled") === "true";
    } catch {
      return false;
    }
  });

  // --- AUTOMATED VISUAL RAINBOW ALARM STATE AND EFFECTS ---
  const [showRainbowFlash, setShowRainbowFlash] = React.useState<boolean>(false);
  const prevActiveItemIdRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_schedule_testing_diagnostics_enabled", String(testingDiagnosticsEnabled));
    } catch {}
    if (!testingDiagnosticsEnabled) {
      setIsSimulated(false);
      setSimulatedTimeOffset(0);
      setTimeSpeed(1);
      setShowRainbowFlash(false);
      stopAllAlarmsAndVoices();
    }
  }, [testingDiagnosticsEnabled, setIsSimulated, setSimulatedTimeOffset, setTimeSpeed]);

  React.useEffect(() => {
    const activeItemId = currentPeriod?.id || currentTransition?.id || null;
    if (activeItemId && activeItemId !== prevActiveItemIdRef.current) {
      prevActiveItemIdRef.current = activeItemId;
      if (rainbowAlarmEnabled) {
        setShowRainbowFlash(true);
        const timer = setTimeout(() => {
          setShowRainbowFlash(false);
        }, 6000); // 6 seconds visual rainbow alarm effect
        return () => clearTimeout(timer);
      }
    } else if (!activeItemId) {
      prevActiveItemIdRef.current = null;
    }
  }, [currentPeriod?.id, currentTransition?.id, rainbowAlarmEnabled]);

  const [collapsedNextColor, setCollapsedNextColor] = React.useState<string>(
    () => {
      try {
        return (
          localStorage.getItem("bell_schedule_collapsed_next_color") ||
          "#64748b"
        );
      } catch {
        return "#64748b";
      }
    },
  );

  const [collapsedNextSize, setCollapsedNextSize] = React.useState<number>(
    () => {
      try {
        const saved = localStorage.getItem(
          "bell_schedule_collapsed_next_size_v3",
        );
        return saved ? parseInt(saved, 10) : 28;
      } catch {
        return 28;
      }
    },
  );

  const [collapsedBgColor, setCollapsedBgColor] = React.useState<string>(() => {
    try {
      return (
        localStorage.getItem("bell_schedule_collapsed_bg_color") || "#ffffff"
      );
    } catch {
      return "#ffffff";
    }
  });

  const [collapsedFontFamily, setCollapsedFontFamily] = React.useState<string>(
    () => {
      try {
        return (
          localStorage.getItem("bell_schedule_collapsed_font_family") ||
          "font-sans"
        );
      } catch {
        return "font-sans";
      }
    },
  );

  const [collapsedAlign, setCollapsedAlign] = React.useState<string>(() => {
    try {
      return (
        localStorage.getItem("bell_schedule_collapsed_align") || "text-center"
      );
    } catch {
      return "text-center";
    }
  });

  const [collapsedShowClock, setCollapsedShowClock] = React.useState<boolean>(
    () => {
      try {
        return (
          localStorage.getItem("bell_schedule_collapsed_show_clock") !== "false"
        );
      } catch {
        return true;
      }
    },
  );

  const [collapsedShowSubtimer, setCollapsedShowSubtimer] =
    React.useState<boolean>(() => {
      try {
        return (
          localStorage.getItem("bell_schedule_collapsed_show_subtimer") !==
          "false"
        );
      } catch {
        return true;
      }
    });

  // Kiosk-specific states for Toolbar Customization
  const [kioskHeader, setKioskHeader] = React.useState<string>(() => {
    try {
      return (
        localStorage.getItem("bell_kiosk_header") ||
        "Tee Presentation"
      );
    } catch {
      return "Tee Presentation";
    }
  });

  const [isEditingKioskHeader, setIsEditingKioskHeader] = React.useState<boolean>(false);
  const [tempKioskHeader, setTempKioskHeader] = React.useState<string>("");

  const [editingTitleObjId, setEditingTitleObjId] = React.useState<string | null>(null);
  const [editingTitleTemp, setEditingTitleTemp] = React.useState<string>("");

  const [kioskShowSeconds, setKioskShowSeconds] = React.useState<boolean>(
    () => {
      try {
        return localStorage.getItem("bell_kiosk_show_seconds") !== "false";
      } catch {
        return true;
      }
    },
  );

  const [kioskIs24Hour, setKioskIs24Hour] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem("bell_kiosk_is_24hour") === "true";
    } catch {
      return false;
    }
  });

  const [kioskWeatherCity, setKioskWeatherCity] = React.useState<string>(() => {
    try {
      return (
        localStorage.getItem("bell_kiosk_weather_city") || "Stamford Campus"
      );
    } catch {
      return "Stamford Campus";
    }
  });

  const [kioskWeatherTemp, setKioskWeatherTemp] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_weather_temp");
      return saved ? parseInt(saved, 10) : 68;
    } catch {
      return 68;
    }
  });

  const [kioskWeatherIcon, setKioskWeatherIcon] = React.useState<
    "sunny" | "cloudy" | "rainy" | "snowy" | "windy"
  >(() => {
    try {
      return (
        (localStorage.getItem("bell_kiosk_weather_icon") as any) || "sunny"
      );
    } catch {
      return "sunny";
    }
  });

  const [kioskEmblemType, setKioskEmblemType] = React.useState<
    "shield" | "atom" | "book" | "terminal" | "sports"
  >(() => {
    try {
      return (
        (localStorage.getItem("bell_kiosk_emblem_type") as any) || "shield"
      );
    } catch {
      return "shield";
    }
  });

  // NEW DYNAMIC STATES
  const [kioskZipCode, setKioskZipCode] = React.useState<string>(() => {
    try {
      return localStorage.getItem("bell_kiosk_zip_code") || "06901";
    } catch {
      return "06901";
    }
  });

  const [kioskWeatherLoading, setKioskWeatherLoading] =
    React.useState<boolean>(false);
  const [kioskWeatherError, setKioskWeatherError] = React.useState<
    string | null
  >(null);

  const [kioskThemeMode, setKioskThemeMode] = React.useState<"day" | "night">(
    () => {
      try {
        return (
          (localStorage.getItem("bell_kiosk_theme_mode") as "day" | "night") ||
          "night"
        );
      } catch {
        return "night";
      }
    },
  );
  const isDay = kioskThemeMode === "day";

  const [kioskShowWeather, setKioskShowWeather] = React.useState<boolean>(
    () => {
      try {
        return localStorage.getItem("bell_kiosk_show_weather") !== "false";
      } catch {
        return true;
      }
    },
  );

  const [kioskShowGridBoard, setKioskShowGridBoard] = React.useState<boolean>(
    () => {
      try {
        return localStorage.getItem("bell_kiosk_show_grid_board") === "true";
      } catch {
        return false;
      }
    },
  );

  const [showTableBackgroundGrid, setShowTableBackgroundGrid] = React.useState<boolean>(
    () => {
      try {
        return localStorage.getItem("bell_kiosk_show_table_background_grid") === "true";
      } catch {
        return false;
      }
    },
  );

  const [kioskShowCountdown, setKioskShowCountdown] = React.useState<boolean>(
    () => {
      try {
        return localStorage.getItem("bell_kiosk_show_countdown") !== "false";
      } catch {
        return true;
      }
    },
  );

  const [kioskShowAnnouncements, setKioskShowAnnouncements] =
    React.useState<boolean>(() => {
      try {
        return (
          localStorage.getItem("bell_kiosk_show_announcements") !== "false"
        );
      } catch {
        return true;
      }
    });

  const [kioskShowCustomWidgets, setKioskShowCustomWidgets] =
    React.useState<boolean>(() => {
      try {
        return (
          localStorage.getItem("bell_kiosk_show_custom_widgets") !== "false"
        );
      } catch {
        return true;
      }
    });

  const [kioskTextScale, setKioskTextScale] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_text_scale_v1");
      return saved ? parseFloat(saved) : 1.0;
    } catch {
      return 1.0;
    }
  });

  // --- KIOSK CANVAS DYNAMIC WHITEBOARD OBJECTS STATE ---
  const [canvasZoom, setCanvasZoom] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_canvas_zoom_v2");
      return saved ? parseFloat(saved) : 0.85;
    } catch {
      return 0.85;
    }
  });

  const [isDrawingMode, setIsDrawingMode] = React.useState<boolean>(false);
  const [drawnGuidelines, setDrawnGuidelines] = React.useState<{ id: string; type: 'h' | 'v'; coord: number }[]>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_canvas_guidelines_v2");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [drawingLine, setDrawingLine] = React.useState<{ startX: number; startY: number; endX: number; endY: number } | null>(null);
  const [alignmentNotification, setAlignmentNotification] = React.useState<string | null>(null);

  const [kioskObjects, setKioskObjects] = React.useState<KioskCanvasObject[]>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_canvas_objects_v2");
      if (saved) return JSON.parse(saved);
    } catch {}
    
    return [
      {
        id: "obj-countdown",
        type: "countdown",
        x: 40,
        y: 40,
        width: 440,
        height: 310,
        title: "COUNTDOWN TRACKER"
      },
      {
        id: "obj-weather",
        type: "weather",
        x: 500,
        y: 40,
        width: 440,
        height: 310,
        title: "REGIONAL WEATHER STATS"
      },
      {
        id: "obj-timetable",
        type: "timetable",
        x: 40,
        y: 370,
        width: 900,
        height: 390,
        title: "LIVE SCHEDULING DATABASE"
      },
      {
        id: "obj-bulletins",
        type: "bulletins-list",
        x: 40,
        y: 780,
        width: 440,
        height: 415,
        title: "HEADLINES BULLETIN BOARD"
      },
      {
        id: "obj-custom",
        type: "custom-widget",
        x: 500,
        y: 780,
        width: 440,
        height: 415,
        title: "INTEGRATED ANNOUNCEMENTS"
      },
      {
        id: "obj-message-1",
        type: "individual-card",
        x: 960,
        y: 40,
        width: 330,
        height: 190,
        title: "STUDY GROUP MEMO",
        content: "Physics study group meets at Lab 3 at 4pm today! Bring your formulas.",
        bgColor: "#FEF08A"
      },
      {
        id: "obj-message-2",
        type: "individual-card",
        x: 1315,
        y: 40,
        width: 335,
        height: 190,
        title: "CHEMISTRY ASSISTANCE",
        content: "Need extra help with Chemistry? See Coach Dave near the gateway.",
        bgColor: "#BFDBFE"
      },
      {
        id: "obj-message-3",
        type: "individual-card",
        x: 960,
        y: 255,
        width: 330,
        height: 190,
        title: "PEP RALLY ALERT",
        content: "Don't forget: Friday is the school pep rally. Theme is Indigo! Wear your school gear.",
        bgColor: "#A7F3D0"
      },
      {
        id: "obj-card-1",
        type: "individual-card",
        x: 1315,
        y: 255,
        width: 335,
        height: 190,
        title: "ROADWAY TRAFFIC NOTICE",
        content: "Gateway tolls are suspended for current academic staff. Display your physical vehicle sticker for automatic camera identification.",
        bgColor: "#312E81",
        iconIndex: 1
      }
    ];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_canvas_zoom_v2", String(canvasZoom));
    } catch {}
  }, [canvasZoom]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_canvas_guidelines_v2", JSON.stringify(drawnGuidelines));
    } catch {}
  }, [drawnGuidelines]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_canvas_objects_v2", JSON.stringify(kioskObjects));
    } catch {}
  }, [kioskObjects]);

  const [headlinesBulletinTitle, setHeadlinesBulletinTitle] = React.useState<string>(() => {
    try {
      return localStorage.getItem("bell_kiosk_headlines_title") || "HEADLINES BULLETIN";
    } catch {
      return "HEADLINES BULLETIN";
    }
  });

  const [schoolAnnouncementsBulletinTitle, setSchoolAnnouncementsBulletinTitle] = React.useState<string>(() => {
    try {
      return localStorage.getItem("bell_kiosk_school_announcements_title") || "SCHOOL ANNOUNCEMENTS BULLETIN";
    } catch {
      return "SCHOOL ANNOUNCEMENTS BULLETIN";
    }
  });

  const [isEditingHeadlinesTitle, setIsEditingHeadlinesTitle] = React.useState<boolean>(false);
  const [tempHeadlinesTitle, setTempHeadlinesTitle] = React.useState<string>("");

  const [isEditingAnnouncementsTitle, setIsEditingAnnouncementsTitle] = React.useState<boolean>(false);
  const [tempAnnouncementsTitle, setTempAnnouncementsTitle] = React.useState<string>("");

  const handleSaveHeadlinesTitle = (newTitle: string) => {
    const cleanTitle = newTitle.trim() || "HEADLINES BULLETIN";
    setHeadlinesBulletinTitle(cleanTitle);
    try {
      localStorage.setItem("bell_kiosk_headlines_title", cleanTitle);
    } catch {}
    setIsEditingHeadlinesTitle(false);
  };

  const handleSaveSchoolAnnouncementsTitle = (newTitle: string) => {
    const cleanTitle = newTitle.trim() || "SCHOOL ANNOUNCEMENTS BULLETIN";
    setSchoolAnnouncementsBulletinTitle(cleanTitle);
    try {
      localStorage.setItem("bell_kiosk_school_announcements_title", cleanTitle);
    } catch {}
    setIsEditingAnnouncementsTitle(false);
  };

  const [kioskAnnouncements, setKioskAnnouncements] = React.useState<
    KioskAnnouncement[]
  >(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_announcements_v2");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: "ann-1",
        title: "Welcome Back, Rangers!",
        content:
          "Check the bulletin daily for modern updates & school announcements.",
        type: "success",
        timestamp: "Just now",
      },
      {
        id: "ann-2",
        title: "Science Labs Schedule Extension",
        content: "Extended atomic energy labs on Wednesdays from 3PM to 5PM.",
        type: "info",
        timestamp: "1 hour ago",
      },
    ];
  });

  const [kioskCustomWidgets, setKioskCustomWidgets] = React.useState<
    KioskCustomWidget[]
  >(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_custom_widgets_v2");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: "cw-1",
        title: "Library Quiet Hours",
        content:
          "Silent reading & terminal study hours are active on level 2. Refreshments allowed in designated zones only.",
        bgColor: "#1E1B4B",
        iconIndex: 3,
      },
    ];
  });

  const [kioskWidgetOrder, setKioskWidgetOrder] = React.useState<string[]>(
    () => {
      try {
        const saved = localStorage.getItem("bell_kiosk_widget_order_v1");
        return saved
          ? JSON.parse(saved)
          : ["countdown", "weather", "announcements", "timetable", "custom"];
      } catch {
        return ["countdown", "weather", "announcements", "timetable", "custom"];
      }
    },
  );

  const [kioskWidgetSpans, setKioskWidgetSpans] = React.useState<
    Record<string, number>
  >(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_widget_spans_v1");
      return saved
        ? JSON.parse(saved)
        : {
            countdown: 6,
            weather: 6,
            announcements: 12,
            timetable: 12,
            custom: 12,
          };
    } catch {
      return {
        countdown: 6,
        weather: 6,
        announcements: 12,
        timetable: 12,
        custom: 12,
      };
    }
  });

  const [draggedWidgetId, setDraggedWidgetId] = React.useState<string | null>(
    null,
  );

  const handleWidgetDragStart = (e: React.DragEvent, id: string) => {
    setDraggedWidgetId(id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleWidgetDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (!draggedWidgetId || draggedWidgetId === id) return;
    const fromIndex = kioskWidgetOrder.indexOf(draggedWidgetId);
    const toIndex = kioskWidgetOrder.indexOf(id);
    if (fromIndex !== -1 && toIndex !== -1) {
      const newOrder = [...kioskWidgetOrder];
      newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, draggedWidgetId);
      setKioskWidgetOrder(newOrder);
    }
  };

  const handleWidgetDragEnd = () => {
    setDraggedWidgetId(null);
  };

  const handleWidgetMove = (id: string, direction: "left" | "right") => {
    const idx = kioskWidgetOrder.indexOf(id);
    if (idx === -1) return;
    const newIdx = direction === "left" ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= kioskWidgetOrder.length) return;
    const newOrder = [...kioskWidgetOrder];
    const [removed] = newOrder.splice(idx, 1);
    newOrder.splice(newIdx, 0, removed);
    setKioskWidgetOrder(newOrder);
  };

  // State buffers for new announcements and widgets addition
  const [newAnnTitle, setNewAnnTitle] = React.useState<string>("");
  const [newAnnContent, setNewAnnContent] = React.useState<string>("");
  const [newAnnType, setNewAnnType] = React.useState<
    "info" | "warning" | "alert" | "success"
  >("info");

  const [newWidgetTitle, setNewWidgetTitle] = React.useState<string>("");
  const [newWidgetContent, setNewWidgetContent] = React.useState<string>("");
  const [newWidgetBgColor, setNewWidgetBgColor] =
    React.useState<string>("#312e81");
  const [newWidgetIconIdx, setNewWidgetIconIdx] = React.useState<number>(1);
  const [newWidgetColSpan, setNewWidgetColSpan] = React.useState<1 | 2>(1);
  const [editingWidgetId, setEditingWidgetId] = React.useState<string | null>(null);

  // --- KIOSK CANVAS TABLE WHITEBOARD DYNAMICS & PAINT STATE ---
  const [unlockedObjectIds, setUnlockedObjectIds] = React.useState<string[]>([]);
  const [activeEditingObjId, setActiveEditingObjId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState<string>("");
  const [editContent, setEditContent] = React.useState<string>("");
  const [editBgColor, setEditBgColor] = React.useState<string>("");
  const [editIconIndex, setEditIconIndex] = React.useState<number>(1);
  const [activeDragId, setActiveDragId] = React.useState<string | null>(null);
  const [activeResizeId, setActiveResizeId] = React.useState<string | null>(null);
  const [activeResizeDirection, setActiveResizeDirection] = React.useState<string | null>(null);
  const [activeSelectedObjId, setActiveSelectedObjId] = React.useState<string | null>(null);
  const [bulletinsInnerEdit, setBulletinsInnerEdit] = React.useState<boolean>(false);
  const [bentoInnerEdit, setBentoInnerEdit] = React.useState<boolean>(false);

  const [canvasPanX, setCanvasPanX] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_canvas_pan_x_v2");
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  });

  const [canvasPanY, setCanvasPanY] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_canvas_pan_y_v2");
      return saved ? parseFloat(saved) : 0;
    } catch {
      return 0;
    }
  });

  const [paintMode, setPaintMode] = React.useState<'pan' | 'select' | 'draw'>('pan');
  const typedDeleteBufferRef = React.useRef<string>("");
  const [selectedObjectIds, setSelectedObjectIds] = React.useState<string[]>([]);
  const [dragSelectStart, setDragSelectStart] = React.useState<{ x: number; y: number } | null>(null);
  const [dragSelectEnd, setDragSelectEnd] = React.useState<{ x: number; y: number } | null>(null);
  const [brushColor, setBrushColor] = React.useState<string>("#6366F1");
  const [brushThickness, setBrushThickness] = React.useState<number>(5);
  const [isPainting, setIsPainting] = React.useState<boolean>(false);
  const [currentStroke, setCurrentStroke] = React.useState<{ x: number; y: number }[]>([]);
  const [paintStrokes, setPaintStrokes] = React.useState<{
    id: string;
    points: { x: number; y: number }[];
    color: string;
    thickness: number;
    isStraight?: boolean;
    label?: string;
  }[]>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_table_drawings_v2");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [kioskShowLineRulesEditor, setKioskShowLineRulesEditor] = React.useState<boolean>(false);
  const [showAdvancedKioskControls, setShowAdvancedKioskControls] = React.useState<boolean>(false);
  const [activeDropdown, setActiveDropdown] = React.useState<'create' | 'paint' | 'settings' | 'clipboard' | 'linerules' | 'workspace' | 'workspace_kiosk' | null>(null);

  const currentActiveWorkspace = React.useMemo<'Timeline' | 'Presentation' | 'Mosh'>(() => {
    if (!isCollapsed) return 'Timeline';
    if (isGlitched) return 'Mosh';
    return 'Presentation';
  }, [isCollapsed, isGlitched]);

  const handleChangeWorkspace = (val: 'Timeline' | 'Presentation' | 'Mosh') => {
    if (val === 'Timeline') {
      setIsCollapsed(false);
      setIsGlitched?.(false);
    } else if (val === 'Presentation') {
      setIsCollapsed(true);
      setIsGlitched?.(false);
    } else if (val === 'Mosh') {
      setIsCollapsed(true);
      setIsGlitched?.(true);
    }
    setActiveDropdown(null);
  };

  const [lineRules, setLineRules] = React.useState<LineBehaviorRule[]>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_line_rules");
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: 'rule-indigo', color: '#6366F1', name: 'Grid Snapper Link', behavior: 'grid_align', isActive: true, distanceThreshold: 280 },
      { id: 'rule-emerald', color: '#10B981', name: 'Style & Color Copier', behavior: 'apply_theme', isActive: true, distanceThreshold: 280 },
      { id: 'rule-amber', color: '#F59E0B', name: 'Dimension Equalizer', behavior: 'equalize_size', isActive: true, distanceThreshold: 280 },
      { id: 'rule-rose', color: '#EF4444', name: 'Force Repel Push', behavior: 'repel_away', isActive: true, distanceThreshold: 280 },
      { id: 'rule-pink', color: '#EC4899', name: 'Magnetic Snap Gatherer', behavior: 'magnetic_attract', isActive: true, distanceThreshold: 280 }
    ];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_line_rules", JSON.stringify(lineRules));
    } catch {}
  }, [lineRules]);

  const [isRearrangingToolbar, setIsRearrangingToolbar] = React.useState<boolean>(false);
  const [selectedToolbarButton, setSelectedToolbarButton] = React.useState<string | null>(null);
  const [toolbarButtonsOrder, setToolbarButtonsOrder] = React.useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("bell_kiosk_toolbar_buttons_order_v2");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const defaults = ['add-widgets', 'workspace-mode', 'board-setup', 'line-rules', 'clipboard'];
          const valid = parsed.filter(item => defaults.includes(item));
          defaults.forEach(item => {
            if (!valid.includes(item)) valid.push(item);
          });
          return valid;
        }
      }
    } catch {}
    return ['add-widgets', 'workspace-mode', 'board-setup', 'line-rules', 'clipboard'];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_toolbar_buttons_order_v2", JSON.stringify(toolbarButtonsOrder));
    } catch {}
  }, [toolbarButtonsOrder]);

  const getToolbarItemLabel = (item: string) => {
    switch (item) {
      case 'add-widgets': return "⊕ Add Widgets";
      case 'workspace-mode': return "Workspace Mode";
      case 'board-setup': return "Board Setup";
      case 'line-rules': return "Line Rules";
      case 'clipboard': return "Clipboard";
      default: return "";
    }
  };

  const moveToolbarButton = React.useCallback((itemId: string, direction: 'left' | 'right') => {
    setToolbarButtonsOrder(prev => {
      const index = prev.indexOf(itemId);
      if (index === -1) return prev;
      const newIndex = direction === 'left' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;

      const nextOrder = [...prev];
      const temp = nextOrder[index];
      nextOrder[index] = nextOrder[newIndex];
      nextOrder[newIndex] = temp;
      
      setTimeout(() => {
        showAlertNotification?.(`🥞 Moved "${getToolbarItemLabel(itemId)}" to the ${direction}.`);
      }, 50);
      return nextOrder;
    });
    setSelectedToolbarButton(itemId);
  }, []);

  React.useEffect(() => {
    if (!isRearrangingToolbar || !selectedToolbarButton) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveToolbarButton(selectedToolbarButton, 'left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveToolbarButton(selectedToolbarButton, 'right');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRearrangingToolbar, selectedToolbarButton, moveToolbarButton]);

  const [isPanning, setIsPanning] = React.useState(false);
  const [panStart, setPanStart] = React.useState({ x: 0, y: 0 });
  const [panOffsetStart, setPanOffsetStart] = React.useState({ x: 0, y: 0 });

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_canvas_pan_x_v2", String(canvasPanX));
    } catch {}
  }, [canvasPanX]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_canvas_pan_y_v2", String(canvasPanY));
    } catch {}
  }, [canvasPanY]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_table_drawings_v2", JSON.stringify(paintStrokes));
    } catch {}
  }, [paintStrokes]);

  const showAlertNotification = (msg: string) => {
    setAlignmentNotification(msg);
    setTimeout(() => {
      setAlignmentNotification((curr) => curr === msg ? null : curr);
    }, 5500);
  };

  const getObjFriendlyName = (id: string) => {
    if (id.includes('gimp-whiteboard')) return "GIMP Photo Editor & Paint Studio";
    if (id.includes('countdown')) return "Countdown Tracker Object";
    if (id.includes('weather')) return "Climate Weather Object";
    if (id.includes('timetable')) return "Daily Timetable Object";
    if (id.includes('bulletins')) return "Bulletins Notice Object";
    if (id.includes('custom')) return "Custom Widgets Object";
    if (id.includes('message-wall')) return "Whiteboard Message Wall Object";
    if (id.includes('individual-card')) return "Individual Notice Card Object";
    if (id.includes('webpage')) return "Web Browser Object";
    if (id.includes('clock-obj') || id.includes('clock')) return "Clock Display Object";
    if (id.includes('current-activity')) return "Current Activity Object";
    if (id.includes('presentation-title')) return "Presentation Title Object";
    if (id.includes('media-obj') || id.includes('media')) return "Media Embed Object";
    return "Object Card";
  };

  const startEditingCard = (obj: KioskCanvasObject) => {
    setActiveEditingObjId(obj.id);
    setEditTitle(obj.title || "");
    setEditContent(obj.content || "");
    setEditBgColor(obj.bgColor || "#4F46E5");
    setEditIconIndex(obj.iconIndex ?? 1);
  };

  const saveEditingCard = (objId: string) => {
    setKioskObjects(prev => prev.map(o => {
      if (o.id === objId) {
        return {
          ...o,
          title: editTitle.trim() || o.title,
          content: editContent.trim(),
          bgColor: editBgColor,
          iconIndex: editIconIndex
        };
      }
      return o;
    }));
    setActiveEditingObjId(null);
    showAlertNotification("Successfully saved custom card configurations!");
  };

  // CROQUET GREENLIGHT OBJECT MANIPULATION ENGINE CONTROLS
  const handleDuplicateObject = (objId: string) => {
    const orig = kioskObjects.find(o => o.id === objId);
    if (!orig) return;
    const id = `obj-copy-${Date.now()}`;
    const clone: KioskCanvasObject = {
      ...orig,
      id,
      x: orig.x + 35,
      y: orig.y + 35,
      title: orig.title ? `${orig.title} (Copy)` : "Copied Card",
      isLocked: false // Clones are unlocked by default
    };
    setKioskObjects(prev => [...prev, clone]);
    setActiveSelectedObjId(id);
    setSelectedObjectIds([id]);
    showAlertNotification?.(`📋 Duplicated whiteboard card "${orig.title || 'selected item'}"!`);
  };

  const handleToggleLockObject = (objId: string) => {
    setKioskObjects(prev => prev.map(o => {
      if (o.id === objId) {
        const nextState = !o.isLocked;
        showAlertNotification?.(nextState ? `🔒 Locked "${o.title || 'object'}" layout! It is now pinned in place.` : `🔓 Unlocked "${o.title || 'object'}" dragging.`);
        return { ...o, isLocked: nextState };
      }
      return o;
    }));
  };

  const handleToggleCollapseObject = (objId: string) => {
    setKioskObjects(prev => prev.map(o => {
      if (o.id === objId) {
        const nextHidden = !o.isCollapsed;
        if (nextHidden) {
          return {
            ...o,
            isCollapsed: nextHidden,
            lastHeightBeforeCollapse: o.height,
            height: 38 // Clean compact header-only limit
          };
        } else {
          return {
            ...o,
            isCollapsed: nextHidden,
            height: o.lastHeightBeforeCollapse || 300
          };
        }
      }
      return o;
    }));
  };

  const handleBringToFront = (objId: string) => {
    setKioskObjects(prev => {
      const idx = prev.findIndex(o => o.id === objId);
      if (idx === -1) return prev;
      const arr = [...prev];
      const [item] = arr.splice(idx, 1);
      arr.push(item);
      return arr;
    });
    showAlertNotification?.(`🥞 Brought object card to the very top front of the layout.`);
  };

  const handleSendToBack = (objId: string) => {
    setKioskObjects(prev => {
      const idx = prev.findIndex(o => o.id === objId);
      if (idx === -1) return prev;
      const arr = [...prev];
      const [item] = arr.splice(idx, 1);
      arr.unshift(item);
      return arr;
    });
    showAlertNotification?.(`🥞 Sent object card to the very bottom layer of the layout.`);
  };

  // Multiple selection interactive multi-layout coordinate alignment grids (Greenlight-core)
  const handleAlignSelectedLeft = () => {
    if (selectedObjectIds.length < 2) return;
    const selected = kioskObjects.filter(o => selectedObjectIds.includes(o.id));
    const minX = Math.min(...selected.map(o => o.x));
    setKioskObjects(prev => prev.map(o => {
      if (selectedObjectIds.includes(o.id) && !o.isLocked) {
        return { ...o, x: minX };
      }
      return o;
    }));
    showAlertNotification?.("🎯 Multi-aligned selected card margins perfectly to the left!");
  };

  const handleAlignSelectedTop = () => {
    if (selectedObjectIds.length < 2) return;
    const selected = kioskObjects.filter(o => selectedObjectIds.includes(o.id));
    const minY = Math.min(...selected.map(o => o.y));
    setKioskObjects(prev => prev.map(o => {
      if (selectedObjectIds.includes(o.id) && !o.isLocked) {
        return { ...o, y: minY };
      }
      return o;
    }));
    showAlertNotification?.("🎯 Multi-aligned selected card margins perfectly to the top!");
  };

  const handleArrangeSelectedGrid = () => {
    if (selectedObjectIds.length < 2) return;
    const selected = kioskObjects.filter(o => selectedObjectIds.includes(o.id));
    const startX = Math.min(...selected.map(o => o.x));
    const startY = Math.min(...selected.map(o => o.y));
    selected.sort((a,b) => a.x - b.x || a.y - b.y);

    const columns = Math.ceil(Math.sqrt(selected.length));
    const hGap = 24;
    const vGap = 24;

    setKioskObjects(prev => {
      let counter = 0;
      return prev.map(o => {
        if (selectedObjectIds.includes(o.id) && !o.isLocked) {
          const colIdx = counter % columns;
          const rowIdx = Math.floor(counter / columns);
          counter++;
          return {
            ...o,
            x: startX + colIdx * (o.width + hGap),
            y: startY + rowIdx * ((o.isCollapsed ? 38 : o.height) + vGap)
          };
        }
        return o;
      });
    });
    showAlertNotification?.("📊 Arranged selected whiteboard pieces cleanly in an auto-spaced grid!");
  };

  const handleCascadeSelected = () => {
    if (selectedObjectIds.length < 1) return;
    const selected = kioskObjects.filter(o => selectedObjectIds.includes(o.id));
    const startX = Math.min(...selected.map(o => o.x));
    const startY = Math.min(...selected.map(o => o.y));

    setKioskObjects(prev => {
      let idx = 0;
      return prev.map(o => {
        if (selectedObjectIds.includes(o.id) && !o.isLocked) {
          const shift = idx * 28;
          idx++;
          return { ...o, x: startX + shift, y: startY + shift };
        }
        return o;
      });
    });
    showAlertNotification?.("🥞 Arranged selected workspace items in a cascaded stack!");
  };

  const handleNormalizeSelectedSizes = () => {
    if (selectedObjectIds.length < 2) return;
    const masterObj = kioskObjects.find(o => o.id === selectedObjectIds[0]);
    if (!masterObj) return;

    setKioskObjects(prev => prev.map(o => {
      if (selectedObjectIds.includes(o.id) && !o.isLocked) {
        return {
          ...o,
          width: masterObj.width,
          height: o.isCollapsed ? o.height : masterObj.height
        };
      }
      return o;
    }));
    showAlertNotification?.(`📐 Conformed sizes of selected cards to match "${masterObj.title || 'primary card'}".`);
  };

  const handleAddNewObject = (type: KioskCanvasObject['type']) => {
    const id = `obj-${type}-${Date.now()}`;
    let width = 450;
    let height = 320;
    let title = `${type.replace("-", " ").toUpperCase()}`;
    let content = "";
    let bgColor = "#4F46E5";
    let iconIndex = 1;

    if (type === "timetable") {
      width = 900;
      height = 400;
      title = "LIVE SCHEDULING DATABASE";
    } else if (type === "message-wall") {
      width = 460;
      height = 450;
      title = "LOCAL CAMPUS MESSAGE WALL";
    } else if (type === "individual-card") {
      width = 450;
      height = 260;
      title = "EDITORIAL BOARD NOTICE CARD";
      bgColor = "#1E1B4B";
      content = "Click the pencil icon in the corner of this object to customize its title, detailed description, and color styles instantly.";
    } else if (type === "bulletins-list") {
      width = 450;
      height = 415;
      title = "HEADLINES BULLETIN BOARD";
    } else if (type === "custom-widget") {
      width = 450;
      height = 415;
      title = "INTEGRATED ANNOUNCEMENTS";
    } else if (type === "webpage") {
      width = 560;
      height = 480;
      title = "HYPERLINK WEB BROWSER";
      content = "https://en.wikipedia.org/wiki/Special:Random";
    } else if (type === "gimp-whiteboard") {
      width = 740;
      height = 580;
      title = "GIMP PROTO PHOTO EDITOR & BRAND PAINT STUDIO";
      bgColor = "#EF103B";
    } else if (type === "clock") {
      width = 450;
      height = 240;
      title = "DIGITAL WALL CLOCK";
      bgColor = "#1E1B4B";
    } else if (type === "current-activity") {
      width = 450;
      height = 280;
      title = "CURRENT SCHEDULED ACTIVITY";
      bgColor = "#064E3B";
    } else if (type === "presentation-title") {
      width = 500;
      height = 200;
      title = "PRESENTATION TITLE CARD";
      bgColor = "#4F46E5";
      content = kioskHeader;
    } else if (type === "media") {
      width = 450;
      height = 320;
      title = "MEDIA EMBED SCREEN";
      bgColor = "#0369A1";
      content = "https://www.youtube.com/embed/5qap5aO4i9A";
    }

    // Place card near the center of visible view or offset from existing objects
    const newObj: KioskCanvasObject = {
      id,
      type,
      x: Math.round(-canvasPanX + 200 + (kioskObjects.length * 40) % 250),
      y: Math.round(-canvasPanY + 150 + (kioskObjects.length * 45) % 180),
      width,
      height,
      title,
      content,
      bgColor,
      iconIndex,
      stickyNotes: type === 'message-wall' ? [
        { id: `note-${Date.now()}-1`, text: "Physics study group meets at Lab 3 at 4pm today!", color: "#FEF08A", x: 20, y: 70 },
        { id: `note-${Date.now()}-2`, text: "Need extra help with Chemistry? See Coach Dave.", color: "#BFDBFE", x: 230, y: 150 }
      ] : undefined
    };

    setKioskObjects(prev => [...prev, newObj]);
    showAlertNotification(`Created a new ${type.replace("-", " ")} object on the table! Double-tap to unlock and move.`);
  };

  const handleRestoreDefaults = () => {
    if (window.confirm("Are you sure you want to restore the default object positions on the table? Current layout will be replaced.")) {
      setKioskObjects([
        {
          id: "obj-countdown",
          type: "countdown",
          x: 40,
          y: 40,
          width: 440,
          height: 310,
          title: "COUNTDOWN TRACKER"
        },
        {
          id: "obj-weather",
          type: "weather",
          x: 500,
          y: 40,
          width: 440,
          height: 310,
          title: "REGIONAL WEATHER STATS"
        },
        {
          id: "obj-timetable",
          type: "timetable",
          x: 40,
          y: 370,
          width: 900,
          height: 390,
          title: "LIVE SCHEDULING DATABASE"
        },
        {
          id: "obj-bulletins",
          type: "bulletins-list",
          x: 40,
          y: 780,
          width: 440,
          height: 415,
          title: "HEADLINES BULLETIN BOARD"
        },
        {
          id: "obj-custom",
          type: "custom-widget",
          x: 500,
          y: 780,
          width: 440,
          height: 415,
          title: "INTEGRATED ANNOUNCEMENTS"
        },
        {
          id: "obj-message-wall",
          type: "message-wall",
          x: 960,
          y: 40,
          width: 450,
          height: 440,
          title: "TEE BB MESSAGE WALL",
          stickyNotes: [
            { id: "note-1", text: "Physics study group meets at Lab 3 at 4pm today!", color: "#FEF08A", x: 20, y: 70 },
            { id: "note-2", text: "Need extra help with Chemistry? See Coach Dave near the gateway.", color: "#BFDBFE", x: 230, y: 150 },
            { id: "note-3", text: "Don't forget: Friday is the pep rally. Theme is Indigo!", color: "#A7F3D0", x: 40, y: 280 }
          ]
        },
        {
          id: "obj-card-1",
          type: "individual-card",
          x: 960,
          y: 500,
          width: 450,
          height: 260,
          title: "ROADWAY TRAFFIC NOTICE",
          content: "Gateway tolls are suspended for current academic staff. Display your physical vehicle sticker for automatic camera identification.",
          bgColor: "#312E81",
          iconIndex: 1
        }
      ]);
      setPaintStrokes([]);
      setDrawnGuidelines([]);
      setCanvasZoom(0.85);
      setCanvasPanX(0);
      setCanvasPanY(0);
      setUnlockedObjectIds([]);
      showAlertNotification("Restored default table wood canvas positions!");
    }
  };

  const handleStickyDragStart = (e: React.PointerEvent<HTMLDivElement>, objId: string, noteId: string) => {
    e.stopPropagation();
    const obj = kioskObjects.find(o => o.id === objId);
    if (!obj || !obj.stickyNotes) return;
    const note = obj.stickyNotes.find(n => n.id === noteId);
    if (!note) return;

    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}

    const startX = e.clientX;
    const startY = e.clientY;
    const startNoteX = note.x;
    const startNoteY = note.y;

    const handlePointerMove = (moveEv: PointerEvent) => {
      const deltaX = (moveEv.clientX - startX) / canvasZoom;
      const deltaY = (moveEv.clientY - startY) / canvasZoom;

      setKioskObjects(prev => prev.map(o => {
        if (o.id === objId && o.stickyNotes) {
          return {
            ...o,
            stickyNotes: o.stickyNotes.map(n => {
              if (n.id === noteId) {
                return {
                  ...n,
                  x: Math.max(10, Math.min(obj.width - 130, Math.round(startNoteX + deltaX))),
                  y: Math.max(50, Math.min(obj.height - 130, Math.round(startNoteY + deltaY)))
                };
              }
              return n;
            })
          };
        }
        return o;
      }));
    };

    const handlePointerUp = (upEv: PointerEvent) => {
      try {
        el.releasePointerCapture(upEv.pointerId);
      } catch {}
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
  };

  // Convert client cursor coordinates to zoomed & panned table canvas space
  const getCanvasCoords = (clientX: number, clientY: number, containerElement: HTMLDivElement) => {
    const rect = containerElement.getBoundingClientRect();
    const x = (clientX - rect.left - canvasPanX) / canvasZoom;
    const y = (clientY - rect.top - canvasPanY) / canvasZoom;
    return { x, y };
  };

  // Drag Pointer loop for moving objects smoothly
  const handleObjectPointerDown = (e: React.PointerEvent<HTMLDivElement>, objId: string) => {
    const target = e.target as HTMLElement;
    const isInteractive = (
      target.closest('button') || 
      target.closest('input') || 
      target.closest('select') || 
      target.closest('textarea') || 
      target.closest('.scrollbar-thin') || 
      target.closest('.overflow-y-auto') ||
      target.closest('a')
    );

    const isCtrlOrShift = e.shiftKey || e.ctrlKey || e.metaKey;
    setSelectedObjectIds(prev => {
      if (isCtrlOrShift) {
        if (prev.includes(objId)) {
          return prev;
        } else {
          return [...prev, objId];
        }
      } else {
        if (prev.includes(objId)) {
          return prev;
        } else {
          return [objId];
        }
      }
    });
    if (activeSelectedObjId !== objId) {
      setActiveSelectedObjId(objId);
    }
    
    // Seamlessly bring the clicked card to front!
    handleBringToFront(objId);

    if (isInteractive) {
      return;
    }

    const clickedObj = kioskObjects.find(o => o.id === objId);
    if (clickedObj?.isLocked) {
      showAlertNotification?.("🔒 This object is currently locked! Toggle lock off in its title bar to drag.");
      return;
    }

    e.stopPropagation();
    const objEl = e.currentTarget;
    try {
      objEl.setPointerCapture(e.pointerId);
    } catch {}

    const startX = e.clientX;
    const startY = e.clientY;

    const isMultiDrag = selectedObjectIds.includes(objId);
    const dragIds = isMultiDrag ? selectedObjectIds : [objId];

    // Capture starting offsets/positions of all participating objects at pointer down
    const originalPositions = kioskObjects
      .filter(o => dragIds.includes(o.id) && !o.isLocked)
      .map(o => ({ id: o.id, x: o.x, y: o.y }));

    setActiveDragId(objId);

    const handlePointerMove = (moveEv: PointerEvent) => {
      const deltaX = (moveEv.clientX - startX) / canvasZoom;
      const deltaY = (moveEv.clientY - startY) / canvasZoom;

      setKioskObjects(prev => prev.map(o => {
        const orig = originalPositions.find(op => op.id === o.id);
        if (orig) {
          return {
            ...o,
            x: Math.round(orig.x + deltaX),
            y: Math.round(orig.y + deltaY)
          };
        }
        return o;
      }));
    };

    const handlePointerUp = (upEv: PointerEvent) => {
      try {
        objEl.releasePointerCapture(upEv.pointerId);
      } catch {}
      setActiveDragId(null);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  // 8-directional Resizer on whiteboard objects
  const handleObjectResizePointerDown = (e: React.PointerEvent<HTMLDivElement>, objId: string, dir: string) => {
    const currentObj = kioskObjects.find(o => o.id === objId);
    if (!currentObj) return;

    if (currentObj.isLocked) {
      showAlertNotification?.("🔒 This object is currently locked! Toggle lock off in its title bar to resize.");
      return;
    }

    e.stopPropagation();
    e.preventDefault();
    const handleEl = e.currentTarget;
    try {
      handleEl.setPointerCapture(e.pointerId);
    } catch {}

    const startX = e.clientX;
    const startY = e.clientY;

    const startWidth = currentObj.width;
    const startHeight = currentObj.height;
    const startXCoord = currentObj.x;
    const startYCoord = currentObj.y;

    setActiveResizeId(objId);
    setActiveResizeDirection(dir);

    const handlePointerMove = (moveEv: PointerEvent) => {
      const deltaX = (moveEv.clientX - startX) / canvasZoom;
      const deltaY = (moveEv.clientY - startY) / canvasZoom;

      setKioskObjects(prev => prev.map(o => {
        if (o.id === objId) {
          let newWidth = startWidth;
          let newHeight = startHeight;
          let newX = startXCoord;
          let newY = startYCoord;

          // Horizontal Resizing
          if (dir.includes('e')) {
            newWidth = Math.max(160, startWidth + deltaX);
          } else if (dir.includes('w')) {
            newWidth = Math.max(160, startWidth - deltaX);
            newX = startXCoord + (startWidth - newWidth);
          }

          // Vertical Resizing
          if (dir.includes('s')) {
            newHeight = Math.max(120, startHeight + deltaY);
          } else if (dir.includes('n')) {
            newHeight = Math.max(120, startHeight - deltaY);
            newY = startYCoord + (startHeight - newHeight);
          }

          return {
            ...o,
            width: Math.round(newWidth),
            height: Math.round(newHeight),
            x: Math.round(newX),
            y: Math.round(newY)
          };
        }
        return o;
      }));
    };

    const handlePointerUp = (upEv: PointerEvent) => {
      try {
        handleEl.releasePointerCapture(upEv.pointerId);
      } catch {}
      setActiveResizeId(null);
      setActiveResizeDirection(null);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  // Double Click / Tap Unlock Toggler
  const handleObjectDoubleTap = (objId: string) => {
    setUnlockedObjectIds(prev => {
      const has = prev.includes(objId);
      if (has) {
        showAlertNotification(`🔒 Locked ${getObjFriendlyName(objId)} in its current position on the table.`);
        return prev.filter(id => id !== objId);
      } else {
        showAlertNotification(`🔓 Unlocked ${getObjFriendlyName(objId)}! You can now drag it anywhere on the table.`);
        return [...prev, objId];
      }
    });
  };

  // Smooth wheel zoom listener centering on cursor
  const handleTableWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // If the scroll target is a textarea or input, or inside a scrollable div (like our scrollbars), let standard scrolling occur instead of zooming!
    const target = e.target as HTMLElement;
    if (target.closest('textarea') || target.closest('input') || target.closest('.scrollbar-thin') || target.closest('.overflow-y-auto')) {
      return; // Do not zoom the workspace canvas when scrolling contents!
    }

    e.stopPropagation();
    const zoomIntensity = 0.08;
    const scaleFactor = e.deltaY < 0 ? (1 + zoomIntensity) : (1 - zoomIntensity);
    const nextZoom = Math.max(0.15, Math.min(3.5, canvasZoom * scaleFactor));

    const rect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const nextPanX = mouseX - (mouseX - canvasPanX) * (nextZoom / canvasZoom);
    const nextPanY = mouseY - (mouseY - canvasPanY) * (nextZoom / canvasZoom);

    setCanvasZoom(nextZoom);
    setCanvasPanX(nextPanX);
    setCanvasPanY(nextPanY);
  };

  // Unified Pointer events on the Table background
  const handleTablePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return; // ignore right clicks
    
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('select') || target.closest('textarea')) {
      return;
    }

    let coords = getCanvasCoords(e.clientX, e.clientY, e.currentTarget);
    if (showTableBackgroundGrid) {
      coords = {
        x: Math.round(coords.x / 32) * 32,
        y: Math.round(coords.y / 32) * 32
      };
    }

    if (paintMode === 'draw') {
      setIsPainting(true);
      setCurrentStroke([coords]);
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (paintMode === 'select' || e.shiftKey || e.ctrlKey || e.metaKey) {
      setDragSelectStart(coords);
      setDragSelectEnd(coords);
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
        setSelectedObjectIds([]);
        setActiveSelectedObjId(null);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
      setPanOffsetStart({ x: canvasPanX, y: canvasPanY });
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleTablePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.y;
      setCanvasPanX(panOffsetStart.x + dx);
      setCanvasPanY(panOffsetStart.y + dy);
    } else if (isPainting) {
      let coords = getCanvasCoords(e.clientX, e.clientY, e.currentTarget);
      if (showTableBackgroundGrid) {
        coords = {
          x: Math.round(coords.x / 32) * 32,
          y: Math.round(coords.y / 32) * 32
        };
      }
      setCurrentStroke(prev => [...prev, coords]);
    } else if (dragSelectStart) {
      const coords = getCanvasCoords(e.clientX, e.clientY, e.currentTarget);
      setDragSelectEnd(coords);

      const minX = Math.min(dragSelectStart.x, coords.x);
      const maxX = Math.max(dragSelectStart.x, coords.x);
      const minY = Math.min(dragSelectStart.y, coords.y);
      const maxY = Math.max(dragSelectStart.y, coords.y);

      const intersectingIds = kioskObjects
        .filter(obj => (
          obj.x < maxX &&
          obj.x + obj.width > minX &&
          obj.y < maxY &&
          obj.y + obj.height > minY
        ))
        .map(obj => obj.id);

      setSelectedObjectIds(intersectingIds);
      if (intersectingIds.length > 0) {
        setActiveSelectedObjId(intersectingIds[intersectingIds.length - 1]);
      } else {
        setActiveSelectedObjId(null);
      }
    }
  };

  const handleTablePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isPanning) {
      setIsPanning(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    } else if (dragSelectStart) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      if (dragSelectEnd) {
        const dx = dragSelectEnd.x - dragSelectStart.x;
        const dy = dragSelectEnd.y - dragSelectStart.y;
        if (Math.sqrt(dx * dx + dy * dy) < 4) {
          setSelectedObjectIds([]);
          setActiveSelectedObjId(null);
        }
      }
      setDragSelectStart(null);
      setDragSelectEnd(null);
    } else if (isPainting) {
      setIsPainting(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}

      if (currentStroke.length < 2) {
        setCurrentStroke([]);
        return;
      }

      const p1 = currentStroke[0];
      const p2 = currentStroke[currentStroke.length - 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.sqrt(dx * dx + dy * dy);

      if (len < 8) {
        setCurrentStroke([]);
        return;
      }

      // Detect straight horizontal vs vertical drawing intents (imperfect lines to straight ones)
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);
      const isHorizontal = absDx > 2.0 * absDy;
      const isVertical = absDy > 2.0 * absDx;
      const isRoughlyStraight = isHorizontal || isVertical;

      let programmedSnap = false;
      let relationLabel = "";
      let finalPoints = currentStroke;

      // 1. Programmable Dynamic Line Link Action Rule Matches:
      // Users can configure how specific brush colors and types of drawn lines impact interactive whiteboard elements
      let objA: KioskCanvasObject | null = null;
      let objB: KioskCanvasObject | null = null;
      let distA = 999999;
      let distB = 999999;

      kioskObjects.forEach(obj => {
        const cx = obj.x + obj.width / 2;
        const cy = obj.y + obj.height / 2;
        const dA = Math.sqrt((cx - p1.x) ** 2 + (cy - p1.y) ** 2);
        const dB = Math.sqrt((cx - p2.x) ** 2 + (cy - p2.y) ** 2);

        if (dA < distA) {
          distA = dA;
          objA = obj;
        }
        if (dB < distB) {
          distB = dB;
          objB = obj;
        }
      });

      // Query active programmed rules for the brush color drawn
      const activeRuleMatch = lineRules.find(r => r.isActive && r.color.toLowerCase() === brushColor.toLowerCase());
      const maxAllowedDistance = activeRuleMatch ? (activeRuleMatch.distanceThreshold ?? 280) : 280;

      // If line started near objA and finished near objB (and they are separate objects!)
      if (objA && objB && (objA as KioskCanvasObject).id !== (objB as KioskCanvasObject).id && distA < maxAllowedDistance && distB < maxAllowedDistance) {
        const a = objA as KioskCanvasObject;
        const b = objB as KioskCanvasObject;
        const slopeX = Math.abs(dx);
        const slopeY = Math.abs(dy);

        programmedSnap = true;

        if (activeRuleMatch) {
          if (activeRuleMatch.behavior === 'grid_align') {
            setKioskObjects(prev => prev.map(o => {
              if (o.id === b.id) {
                if (slopeX > slopeY) {
                  // Snap horizontally to the right of A, align upper bounds
                  const targetX = dx > 0 ? (a.x + a.width + 24) : (a.x - b.width - 24);
                  return { ...o, x: Math.round(targetX), y: Math.round(a.y) };
                } else {
                  // Snap vertically below A, align left bounds
                  const targetY = dy > 0 ? (a.y + a.height + 24) : (a.y - b.height - 24);
                  return { ...o, x: Math.round(a.x), y: Math.round(targetY) };
                }
              }
              return o;
            }));
            relationLabel = activeRuleMatch.name;
            showAlertNotification(`Line Script Action: [${activeRuleMatch.name}] aligned ${getObjFriendlyName(a.id)} and ${getObjFriendlyName(b.id)}!`);
          } else if (activeRuleMatch.behavior === 'magnetic_attract') {
            setKioskObjects(prev => prev.map(o => {
              if (o.id === b.id) {
                return { ...o, x: Math.round(a.x + 30), y: Math.round(a.y + 30) };
              }
              return o;
            }));
            relationLabel = activeRuleMatch.name;
            showAlertNotification(`Line Script Action: [${activeRuleMatch.name}] magnetically snapped ${getObjFriendlyName(b.id)} to ${getObjFriendlyName(a.id)}!`);
          } else if (activeRuleMatch.behavior === 'repel_away') {
            const magnitude = len || 1;
            const moveDirX = dx / magnitude;
            const moveDirY = dy / magnitude;
            const repellentDistance = 320;
            setKioskObjects(prev => prev.map(o => {
              if (o.id === b.id) {
                return { ...o, x: Math.round(a.x + moveDirX * repellentDistance), y: Math.round(a.y + moveDirY * repellentDistance) };
              }
              return o;
            }));
            relationLabel = activeRuleMatch.name;
            showAlertNotification(`Line Script Action: [${activeRuleMatch.name}] pushed ${getObjFriendlyName(b.id)} 320px away from ${getObjFriendlyName(a.id)}!`);
          } else if (activeRuleMatch.behavior === 'equalize_size') {
            setKioskObjects(prev => prev.map(o => {
              if (o.id === b.id) {
                return { ...o, width: a.width, height: a.height };
              }
              return o;
            }));
            relationLabel = activeRuleMatch.name;
            showAlertNotification(`Line Script Action: [${activeRuleMatch.name}] matched size dimensions of ${getObjFriendlyName(b.id)} with ${getObjFriendlyName(a.id)}!`);
          } else if (activeRuleMatch.behavior === 'apply_theme') {
            setKioskObjects(prev => prev.map(o => {
              if (o.id === b.id) {
                return { ...o, bgColor: a.bgColor || "#312E81", iconIndex: a.iconIndex ?? 1 };
              }
              return o;
            }));
            relationLabel = activeRuleMatch.name;
            showAlertNotification(`Line Script Action: [${activeRuleMatch.name}] replicated themes from ${getObjFriendlyName(a.id)} onto ${getObjFriendlyName(b.id)}!`);
          } else if (activeRuleMatch.behavior === 'lock_toggle') {
            showAlertNotification(`All whiteboard objects are now naturally unlocked and touch-draggable!`);
          }
        } else {
          // Standard traditional snap if no custom rule configured
          setKioskObjects(prev => prev.map(o => {
            if (o.id === b.id) {
              if (slopeX > slopeY) {
                const targetX = dx > 0 ? (a.x + a.width + 24) : (a.x - b.width - 24);
                return { ...o, x: Math.round(targetX), y: Math.round(a.y) };
              } else {
                const targetY = dy > 0 ? (a.y + a.height + 24) : (a.y - b.height - 24);
                return { ...o, x: Math.round(a.x), y: Math.round(targetY) };
              }
            }
            return o;
          }));
          relationLabel = `Grid Aligned: ${getObjFriendlyName(a.id)} ➔ ${getObjFriendlyName(b.id)}`;
          showAlertNotification(`Straightened line connected ${getObjFriendlyName(a.id)} and ${getObjFriendlyName(b.id)}! Autogrid aligned!`);
        }
      }

      // Straightify imperfect drawn alignment markers
      if (isRoughlyStraight || programmedSnap) {
        if (isHorizontal || (programmedSnap && Math.abs(dx) > Math.abs(dy))) {
          finalPoints = [
            { x: p1.x, y: p1.y },
            { x: p2.x, y: p1.y }
          ];
        } else {
          finalPoints = [
            { x: p1.x, y: p1.y },
            { x: p1.x, y: p2.y }
          ];
        }
      }

      // Also align nearby objects to drawn straight guide lines
      if ((isRoughlyStraight || programmedSnap) && !programmedSnap) {
        let alignCount = 0;
        const guideCoord = isHorizontal ? p1.y : p1.x;
        const threshold = 180;

        setKioskObjects(prev => prev.map(obj => {
          if (isHorizontal) {
            const hasBoundNear = Math.abs(obj.y - guideCoord) <= threshold || Math.abs((obj.y + obj.height) - guideCoord) <= threshold;
            if (hasBoundNear) {
              alignCount++;
              return { ...obj, y: Math.round(guideCoord) };
            }
          } else {
            const hasBoundNear = Math.abs(obj.x - guideCoord) <= threshold || Math.abs((obj.x + obj.width) - guideCoord) <= threshold;
            if (hasBoundNear) {
              alignCount++;
              return { ...obj, x: Math.round(guideCoord) };
            }
          }
          return obj;
        }));

        if (alignCount > 0) {
          showAlertNotification(`📐 Beautified straight guide line snaps ${alignCount} objects into neat grid alignment!`);
        } else {
          showAlertNotification(`✏️ Beautified imperfect brush stroke into straight alignment line guide.`);
        }
      }

      setPaintStrokes(prev => [...prev, {
        id: `stroke-${Date.now()}`,
        points: finalPoints,
        color: brushColor,
        thickness: brushThickness,
        isStraight: isRoughlyStraight || programmedSnap,
        label: relationLabel || undefined
      }]);

      setCurrentStroke([]);
    }
  };

  // Aesthetic Auto Grid pack algorithm
  const handleAutoOrganizeGrid = () => {
    // Aligns countdown, weather, timetable, bulletins, custom in a neat modular bento grid
    setKioskObjects(prev => {
      let cardCount = 0;

      const next = prev.map(o => {
        if (o.type === 'countdown') {
          return { ...o, x: 40, y: 40, width: 440, height: 310 };
        }
        if (o.type === 'weather') {
          return { ...o, x: 500, y: 40, width: 440, height: 310 };
        }
        if (o.type === 'timetable') {
          return { ...o, x: 40, y: 374, width: 900, height: 390 };
        }
        if (o.type === 'bulletins-list') {
          return { ...o, x: 40, y: 788, width: 440, height: 415 };
        }
        if (o.type === 'custom-widget') {
          return { ...o, x: 500, y: 788, width: 440, height: 415 };
        }
        if (o.type === 'individual-card') {
          const col = cardCount % 2;
          const row = Math.floor(cardCount / 2);
          cardCount++;
          return { ...o, x: 964 + col * 360, y: 40 + row * 215, width: 330, height: 190 };
        }
        return o;
      });

      return next;
    });

    setCanvasZoom(0.85);
    setCanvasPanX(0);
    setCanvasPanY(0);
    showAlertNotification("🪄 Re-aligned and grouped objects automatically into a beautiful clean workspace grid!");
  };

  const toggleKioskObjectVisibilityState = (type: KioskCanvasObject['type'], visible: boolean) => {
    if (type === 'countdown') setKioskShowCountdown(visible);
    if (type === 'weather') setKioskShowWeather(visible);
    if (type === 'timetable') setKioskShowGridBoard(visible);
    if (type === 'bulletins-list') setKioskShowAnnouncements(visible);
    if (type === 'custom-widget') setKioskShowCustomWidgets(visible);

    setKioskObjects(prev => {
      let next = [...prev];
      const has = next.some(o => o.type === type);
      if (visible && !has) {
        let width = 450;
        let height = 320;
        let title = getObjFriendlyName(type).toUpperCase();
        if (type === 'timetable') {
          width = 900;
          height = 400;
        } else if (type === 'bulletins-list' || type === 'custom-widget') {
          width = 450;
          height = 415;
        }
        next.push({
          id: `obj-${type}`,
          type,
          x: Math.round(-canvasPanX + 100 + (next.length * 40) % 250),
          y: Math.round(-canvasPanY + 80 + (next.length * 40) % 180),
          width,
          height,
          title
        });
      } else if (!visible && has) {
        next = next.filter(o => o.type !== type);
      }
      return next;
    });
  };

  const handleAddAnnouncement = () => {
    if (!newAnnTitle.trim() || !newAnnContent.trim()) return;
    const newAnnouncement: KioskAnnouncement = {
      id: `ann-${Date.now()}`,
      title: newAnnTitle.trim(),
      content: newAnnContent.trim(),
      type: newAnnType,
      timestamp: "Just now",
    };
    setKioskAnnouncements((prev) => [newAnnouncement, ...prev]);
    setNewAnnTitle("");
    setNewAnnContent("");
    setNewAnnType("info");
  };

  const handleRemoveAnnouncement = (id: string) => {
    setKioskAnnouncements((prev) => prev.filter((ann) => ann.id !== id));
  };

  const handleAddCustomWidget = () => {
    if (!newWidgetTitle.trim() || !newWidgetContent.trim()) return;

    if (editingWidgetId) {
      setKioskCustomWidgets((prev) =>
        prev.map((cw) =>
          cw.id === editingWidgetId
            ? {
                ...cw,
                title: newWidgetTitle.trim(),
                content: newWidgetContent.trim(),
                bgColor: newWidgetBgColor,
                iconIndex: newWidgetIconIdx,
                colSpan: newWidgetColSpan,
              }
            : cw
        )
      );
      setEditingWidgetId(null);
    } else {
      const newWidget: KioskCustomWidget = {
        id: `cw-${Date.now()}`,
        title: newWidgetTitle.trim(),
        content: newWidgetContent.trim(),
        bgColor: newWidgetBgColor,
        iconIndex: newWidgetIconIdx,
        colSpan: newWidgetColSpan,
      };
      setKioskCustomWidgets((prev) => [newWidget, ...prev]);
    }

    setNewWidgetTitle("");
    setNewWidgetContent("");
    setNewWidgetBgColor("#312e81");
    setNewWidgetIconIdx(1);
    setNewWidgetColSpan(1);
  };

  const handleEditCustomWidgetStart = (cw: KioskCustomWidget) => {
    setEditingWidgetId(cw.id);
    setNewWidgetTitle(cw.title);
    setNewWidgetContent(cw.content);
    setNewWidgetBgColor(cw.bgColor);
    setNewWidgetIconIdx(cw.iconIndex);
    setNewWidgetColSpan(cw.colSpan || 1);
  };

  const handleCancelCustomWidgetEdit = () => {
    setEditingWidgetId(null);
    setNewWidgetTitle("");
    setNewWidgetContent("");
    setNewWidgetBgColor("#312e81");
    setNewWidgetIconIdx(1);
    setNewWidgetColSpan(1);
  };

  const handleRemoveCustomWidget = (id: string) => {
    if (editingWidgetId === id) {
      handleCancelCustomWidgetEdit();
    }
    setKioskCustomWidgets((prev) => prev.filter((cw) => cw.id !== id));
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name;
    const fileType = file.type || (fileName.endsWith('.heic') ? 'image/heic' : fileName.endsWith('.pdf') ? 'application/pdf' : '');

    if (fileType.includes('image/png') || fileType.includes('image/jpeg') || fileType.includes('image/jpg') || fileType.includes('image/gif')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const logoObj = {
          dataUrl,
          fileName,
          fileType,
        };
        setCustomLogo(logoObj);
        localStorage.setItem("bell_kiosk_custom_logo", JSON.stringify(logoObj));
      };
      reader.readAsDataURL(file);
    } else {
      const logoObj = {
        fileName,
        fileType,
      };
      setCustomLogo(logoObj);
      localStorage.setItem("bell_kiosk_custom_logo", JSON.stringify(logoObj));
    }
  };

  const handleClearLogo = () => {
    setCustomLogo(null);
    localStorage.removeItem("bell_kiosk_custom_logo");
  };

  // REAL WEATHER ZIP LOOKUP ENGINE
  const fetchWeatherByZipCode = async (zip: string) => {
    const cleanZip = zip.trim();
    if (!/^\d{5}$/.test(cleanZip)) {
      setKioskWeatherError("Please enter a valid 5-digit US ZIP code.");
      return;
    }
    setKioskWeatherLoading(true);
    setKioskWeatherError(null);
    try {
      const zipRes = await fetch(`https://api.zippopotam.us/us/${cleanZip}`);
      if (!zipRes.ok) {
        throw new Error(
          "ZIP code not located. Please enter another US ZIP code.",
        );
      }
      const zipData = await zipRes.json();
      const place = zipData.places?.[0];
      if (!place) {
        throw new Error("ZIP coordinates not resolved.");
      }
      const city = `${place["place name"]}, ${place["state abbreviation"]}`;
      const lat = place.latitude;
      const lon = place.longitude;

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&temperature_unit=fahrenheit`,
      );
      if (!weatherRes.ok) {
        throw new Error("Campus climate stream failed to contact sensor.");
      }
      const weatherData = await weatherRes.json();
      const temp = Math.round(weatherData.current?.temperature_2m ?? 68);
      const code = weatherData.current?.weather_code ?? 0;

      let mappedIcon: "sunny" | "cloudy" | "rainy" | "snowy" | "windy" =
        "sunny";
      if (code === 0) {
        mappedIcon = "sunny";
      } else if ([1, 2, 3, 45, 48].includes(code)) {
        mappedIcon = "cloudy";
      } else if (
        [
          51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99,
        ].includes(code)
      ) {
        mappedIcon = "rainy";
      } else if ([71, 73, 75, 77, 85, 86].includes(code)) {
        mappedIcon = "snowy";
      } else {
        mappedIcon = "windy";
      }

      setKioskWeatherCity(city);
      setKioskWeatherTemp(temp);
      setKioskWeatherIcon(mappedIcon);
    } catch (err: any) {
      console.error(err);
      setKioskWeatherError(err.message || "Dynamic weather retrieval offline.");
    } finally {
      setKioskWeatherLoading(false);
    }
  };

  // Persists states with localStorage
  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_header", kioskHeader);
    } catch {}
  }, [kioskHeader]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_show_seconds", String(kioskShowSeconds));
    } catch {}
  }, [kioskShowSeconds]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_is_24hour", String(kioskIs24Hour));
    } catch {}
  }, [kioskIs24Hour]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_weather_city", kioskWeatherCity);
    } catch {}
  }, [kioskWeatherCity]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_weather_temp", String(kioskWeatherTemp));
    } catch {}
  }, [kioskWeatherTemp]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_weather_icon", kioskWeatherIcon);
    } catch {}
  }, [kioskWeatherIcon]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_emblem_type", kioskEmblemType);
    } catch {}
  }, [kioskEmblemType]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_zip_code", kioskZipCode);
    } catch {}
  }, [kioskZipCode]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_theme_mode", kioskThemeMode);
    } catch {}
  }, [kioskThemeMode]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_show_weather", String(kioskShowWeather));
    } catch {}
  }, [kioskShowWeather]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_show_grid_board",
        String(kioskShowGridBoard),
      );
    } catch {}
  }, [kioskShowGridBoard]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_show_table_background_grid",
        String(showTableBackgroundGrid),
      );
    } catch {}
  }, [showTableBackgroundGrid]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_show_countdown",
        String(kioskShowCountdown),
      );
    } catch {}
  }, [kioskShowCountdown]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_show_announcements",
        String(kioskShowAnnouncements),
      );
    } catch {}
  }, [kioskShowAnnouncements]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_show_custom_widgets",
        String(kioskShowCustomWidgets),
      );
    } catch {}
  }, [kioskShowCustomWidgets]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_kiosk_text_scale_v1", String(kioskTextScale));
    } catch {}
  }, [kioskTextScale]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_announcements_v2",
        JSON.stringify(kioskAnnouncements),
      );
    } catch {}
  }, [kioskAnnouncements]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_custom_widgets_v2",
        JSON.stringify(kioskCustomWidgets),
      );
    } catch {}
  }, [kioskCustomWidgets]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_widget_order_v1",
        JSON.stringify(kioskWidgetOrder),
      );
    } catch {}
  }, [kioskWidgetOrder]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_kiosk_widget_spans_v1",
        JSON.stringify(kioskWidgetSpans),
      );
    } catch {}
  }, [kioskWidgetSpans]);

  React.useEffect(() => {
    fetchWeatherByZipCode(kioskZipCode);
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_schedule_view_collapsed", String(isCollapsed));
    } catch {}
  }, [isCollapsed]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_show_config_panel",
        String(showConfigPanel),
      );
    } catch {}
  }, [showConfigPanel]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_section_color",
        collapsedSectionColor,
      );
    } catch {}
  }, [collapsedSectionColor]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_section_size_v3",
        String(collapsedSectionSize),
      );
    } catch {}
  }, [collapsedSectionSize]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_next_color",
        collapsedNextColor,
      );
    } catch {}
  }, [collapsedNextColor]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_next_size_v3",
        String(collapsedNextSize),
      );
    } catch {}
  }, [collapsedNextSize]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_bg_color",
        collapsedBgColor,
      );
    } catch {}
  }, [collapsedBgColor]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_font_family",
        collapsedFontFamily,
      );
    } catch {}
  }, [collapsedFontFamily]);

  React.useEffect(() => {
    try {
      localStorage.setItem("bell_schedule_collapsed_align", collapsedAlign);
    } catch {}
  }, [collapsedAlign]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_show_clock",
        String(collapsedShowClock),
      );
    } catch {}
  }, [collapsedShowClock]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        "bell_schedule_collapsed_show_subtimer",
        String(collapsedShowSubtimer),
      );
    } catch {}
  }, [collapsedShowSubtimer]);

  const PRESET_THEMES = [
    {
      name: "Classic Slate",
      bg: "#ffffff",
      section: "#4f46e5",
      next: "#64748b",
    },
    {
      name: "Onyx Midnight",
      bg: "#0f172a",
      section: "#38bdf8",
      next: "#94a3b8",
    },
    { name: "Forest Moss", bg: "#f4f7f5", section: "#15803d", next: "#4b5563" },
    { name: "Warm Sunset", bg: "#fffbeb", section: "#c2410c", next: "#b45309" },
    {
      name: "Cosmic Coral",
      bg: "#030712",
      section: "#fb7185",
      next: "#94a3b8",
    },
  ];

  const handleApplyPreset = (theme: {
    bg: string;
    section: string;
    next: string;
  }) => {
    setCollapsedBgColor(theme.bg);
    setCollapsedSectionColor(theme.section);
    setCollapsedNextColor(theme.next);
  };

  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);

  // Track browser synthesized voice options
  React.useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const updateVoices = () => {
        setVoices(window.speechSynthesis.getVoices());
      };
      updateVoices();
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  // Clipboard state for kiosk canvas elements
  const [clipboardObjects, setClipboardObjects] = React.useState<KioskCanvasObject[]>([]);

  // --- whiteboard element duplication and copy/paste actions ---
  const handleCopySelectedWhiteboardObjects = () => {
    let targetIds = [...selectedObjectIds];
    if (targetIds.length === 0 && activeSelectedObjId) {
      targetIds = [activeSelectedObjId];
    }

    if (targetIds.length > 0) {
      const toCopy = kioskObjects.filter((o) => targetIds.includes(o.id));
      if (toCopy.length > 0) {
        setClipboardObjects(toCopy);
        showAlertNotification(
          `📋 Copied ${toCopy.length} element${
            toCopy.length > 1 ? "s" : ""
          } to whiteboard clipboard!`,
        );
        return true;
      }
    }
    showAlertNotification("⚠️ Select at least one object on the table whiteboard first to copy!");
    return false;
  };

  const handlePasteWhiteboardObjects = () => {
    if (clipboardObjects.length > 0) {
      const newlyPastedIds: string[] = [];
      const newObjects = clipboardObjects.map((obj, index) => {
        const newId = `obj-${obj.type}-${Date.now()}-${index}-${Math.floor(
          Math.random() * 10000
        )}`;
        newlyPastedIds.push(newId);

        // Find cascading offset position with layout collision checks
        let targetX = obj.x + 40;
        let targetY = obj.y + 40;
        while (
          kioskObjects.some(
            (o) => Math.abs(o.x - targetX) < 5 && Math.abs(o.y - targetY) < 5
          )
        ) {
          targetX += 40;
          targetY += 40;
        }

        // Clone and rename sticky notes inside
        const updatedStickyNotes = obj.stickyNotes?.map((note, idx) => ({
          ...note,
          id: `note-${Date.now()}-${idx}-${Math.floor(
            Math.random() * 10000
          )}`,
        }));

        return {
          ...obj,
          id: newId,
          x: targetX,
          y: targetY,
          stickyNotes: updatedStickyNotes,
        };
      });

      setKioskObjects((prev) => [...prev, ...newObjects]);
      setSelectedObjectIds(newlyPastedIds);
      if (newlyPastedIds.length > 0) {
        setActiveSelectedObjId(newlyPastedIds[newlyPastedIds.length - 1]);
      }
      showAlertNotification(
        `📥 Pasted ${newObjects.length} card${
          newObjects.length > 1 ? "s" : ""
        } on the board with visual offsets!`,
      );
    } else {
      showAlertNotification("⚠️ Whiteboard clipboard is currently empty! Select an object and copy/duplicate first.");
    }
  };

  const handleDeleteSelectedObjects = () => {
    const idsToDelete = [...selectedObjectIds];
    if (activeSelectedObjId && !idsToDelete.includes(activeSelectedObjId)) {
      idsToDelete.push(activeSelectedObjId);
    }
    
    if (idsToDelete.length === 0) return false;

    // Filter out locked cards
    const unlockedIdsToDelete = idsToDelete.filter(id => {
      const obj = kioskObjects.find(o => o.id === id);
      return obj && !obj.isLocked;
    });

    if (unlockedIdsToDelete.length === 0) {
      const lockedCardsSelected = idsToDelete.some(id => kioskObjects.find(o => o.id === id)?.isLocked);
      if (lockedCardsSelected) {
        showAlertNotification?.("🔒 Selected objects are locked! Unlock them first before deleting.");
      }
      return false;
    }

    setKioskObjects(prev => prev.filter(o => {
      if (unlockedIdsToDelete.includes(o.id)) {
        // Uncheck corresponding toggle switches if deleted
        if (o.type === 'countdown') setKioskShowCountdown(false);
        if (o.type === 'weather') setKioskShowWeather(false);
        if (o.type === 'timetable') setKioskShowGridBoard(false);
        if (o.type === 'bulletins-list') setKioskShowAnnouncements(false);
        if (o.type === 'custom-widget') setKioskShowCustomWidgets(false);
        return false;
      }
      return true;
    }));

    // Clear selection
    setSelectedObjectIds(prev => prev.filter(id => !unlockedIdsToDelete.includes(id)));
    if (activeSelectedObjId && unlockedIdsToDelete.includes(activeSelectedObjId)) {
      setActiveSelectedObjId(null);
    }

    showAlertNotification?.(`🗑️ Deleted ${unlockedIdsToDelete.length} card${unlockedIdsToDelete.length > 1 ? "s" : ""} from the table workspace.`);
    return true;
  };

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (active) {
        const tag = active.tagName.toUpperCase();
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          active.getAttribute("contenteditable") === "true"
        ) {
          return;
        }
      }

      // Record any letters typed to spelling "delete" sequentially (type delete-to-delete)
      const char = e.key.toLowerCase();
      if (char.length === 1 && /[a-z]/.test(char)) {
        typedDeleteBufferRef.current = (typedDeleteBufferRef.current + char).slice(-6);
        if (typedDeleteBufferRef.current === "delete") {
          typedDeleteBufferRef.current = "";
          handleDeleteSelectedObjects();
          e.preventDefault();
          return;
        }
      } else {
        // Clear sequence on other keys except modifiers
        if (e.key !== "Shift" && e.key !== "Control" && e.key !== "Meta" && e.key !== "Alt") {
          typedDeleteBufferRef.current = "";
        }
      }

      // Also support hitting the Backspace or Delete keys!
      if (e.key === "Delete" || e.key === "Backspace") {
        if (handleDeleteSelectedObjects()) {
          e.preventDefault();
        }
        return;
      }

      const isModKey = e.ctrlKey || e.metaKey;

      if (isModKey && e.key.toLowerCase() === "c") {
        if (handleCopySelectedWhiteboardObjects()) {
          e.preventDefault();
        }
      }

      if (isModKey && e.key.toLowerCase() === "v") {
        handlePasteWhiteboardObjects();
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedObjectIds, activeSelectedObjId, kioskObjects, clipboardObjects]);

  const handleOuterSizeChange = (val: number) => {
    setOuterLabelSize(val);
    try {
      localStorage.setItem("bell_schedule_outer_label_size_v3", String(val));
    } catch {}
  };

  const handleCountdownSizeChange = (val: number) => {
    setCountdownSize(val);
    try {
      localStorage.setItem("bell_schedule_countdown_size_v3", String(val));
    } catch {}
  };

  // Format utility
  const formatTimeSeconds = (totalSeconds: number) => {
    if (totalSeconds < 0) return "00:00";
    const m = Math.floor(totalSeconds / 60);
    const s = Math.floor(totalSeconds % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatPeriodRemaining = (totalSeconds: number) => {
    if (totalSeconds < 0) return "0m";
    const m = Math.floor(totalSeconds / 60);
    const s = Math.floor(totalSeconds % 60);
    if (m === 0) return `${s}s`;
    return `${m}m ${s}s`;
  };

  // Render SVG Donut progression map chart
  const renderPieChart = () => {
    if (!currentPeriod || currentPeriod.subTimers.length === 0) {
      // Empty placeholder circle
      return (
        <circle
          cx="100"
          cy="100"
          r="70"
          fill="none"
          stroke="#f1f5f9"
          strokeWidth="8"
        />
      );
    }

    const totalPeriodMinutes = currentPeriod.subTimers.reduce(
      (acc, sub) => acc + sub.duration,
      0,
    );
    if (totalPeriodMinutes <= 0) return null;

    let cumulativePercentage = 0;
    const slices: React.ReactNode[] = [];

    // Base dimensions for math
    const cx = 100;
    const cy = 100;
    const radius = 76;

    currentPeriod.subTimers.forEach((sub, idx) => {
      const slicePercentage = sub.duration / totalPeriodMinutes;
      const startPercent = cumulativePercentage;
      const endPercent = cumulativePercentage + slicePercentage;
      cumulativePercentage = endPercent;

      // Translate percentages to radian angles (starting offset -90deg or 12 o'clock)
      const startAngle = (startPercent - 0.25) * 2 * Math.PI;
      const endAngle = (endPercent - 0.25) * 2 * Math.PI;

      // Ensure 100% slices don't crash the SVG math
      const isFullCircle = slicePercentage >= 0.9999;
      const actualEndAngle = isFullCircle
        ? startAngle + 2 * Math.PI - 0.0001
        : endAngle;

      const startX = cx + radius * Math.cos(startAngle);
      const startY = cy + radius * Math.sin(startAngle);
      const endX = cx + radius * Math.cos(actualEndAngle);
      const endY = cy + radius * Math.sin(actualEndAngle);

      const largeArcFlag = slicePercentage > 0.5 ? 1 : 0;

      const pathData = `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY} Z`;
      const resolvedSub = resolveSubTimerColors(sub.color, sub.textColor);
      const isActive = idx === activeSubTimerIdx;

      // Calculate elapsed fraction segment overlay to lighten as time passes
      const activeDurationSecs = sub.duration * 60;
      const elapsedFraction = Math.max(
        0,
        Math.min(1, subTimerElapsedSeconds / activeDurationSecs),
      );

      const elapsedAngle =
        startAngle + (actualEndAngle - startAngle) * elapsedFraction;
      const endX_elapsed = cx + radius * Math.cos(elapsedAngle);
      const endY_elapsed = cy + radius * Math.sin(elapsedAngle);
      const largeArcFlag_elapsed =
        slicePercentage * elapsedFraction > 0.5 ? 1 : 0;
      const elapsedPathData = `M ${cx} ${cy} L ${startX} ${startY} A ${radius} ${radius} 0 ${largeArcFlag_elapsed} 1 ${endX_elapsed} ${endY_elapsed} Z`;

      slices.push(
        <g
          key={sub.id}
          className="relative group cursor-pointer"
          onClick={() => onSubTimerClick(sub, "view")}
        >
          <path
            id={`pie-wedge-${sub.id}`}
            d={pathData}
            fill={resolvedSub.fill}
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinejoin="round"
            className={`transition-all duration-355 ${
              isActive
                ? "opacity-100 filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.15)] scale-[1.01]"
                : idx < activeSubTimerIdx
                  ? "opacity-35" // Passed sub-timers are lighter
                  : "opacity-90 hover:opacity-100"
            }`}
            style={{ transformOrigin: "100px 100px" }}
          />

          {/* Section that becomes lighter as time passes inside the active wedge segment */}
          {isActive && elapsedFraction > 0.001 && (
            <path
              d={elapsedPathData}
              fill="#ffffff"
              opacity="0.55"
              strokeLinejoin="round"
              className="pointer-events-none"
            />
          )}
        </g>,
      );
    });

    return (
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full max-w-[280px] md:max-w-[325px] select-none"
      >
        {/* Slice Wedges */}
        {slices}

        {/* Central white masking circular area to create the hollow donut rim shape */}
        <circle
          cx={cx}
          cy={cy}
          r="52"
          fill="#ffffff"
          stroke="#f1f5f9"
          strokeWidth="1.5"
        />
      </svg>
    );
  };

  const getActiveViewBody = () => {
    // Current Period state exists and is active
    if (currentPeriod) {
      const isLargeScaled = isFullscreen && circularTimerScale > 150;
      const activeTheme = activeSubTimer
        ? resolveSubTimerColors(activeSubTimer.color, activeSubTimer.textColor)
        : resolveSubTimerColors("indigo");
      const resolvedPeriod = resolvePeriodColors(
        currentPeriod.color,
        currentPeriod.textColor,
      );

      const formatSecondsToHHMMValue = (
        secondsSinceMidnight: number,
        is24H: boolean,
      ) => {
        const hours = Math.floor(secondsSinceMidnight / 3600) % 24;
        const minutes = Math.floor((secondsSinceMidnight % 3600) / 60);
        const ampm = is24H ? "" : hours >= 12 ? " PM" : " AM";
        const dH = is24H
          ? hours.toString().padStart(2, "0")
          : (hours % 12 === 0 ? 12 : hours % 12).toString().padStart(2, "0");
        const dM = minutes.toString().padStart(2, "0");
        return `${dH}:${dM}${ampm}`;
      };

      const overallPeriodDuration = currentPeriod.subTimers.reduce(
        (s, t) => s + t.duration,
        0,
      );

      const nextSubTimer =
        currentPeriod.subTimers[activeSubTimerIdx + 1] || null;

      return (
        <div className={`grid grid-cols-1 gap-6 items-center ${
          isLargeScaled ? "flex flex-col justify-center items-center py-10" : "lg:grid-cols-12"
        }`}>
          {/* Circular Countdown Pie Module */}
          <div className={`${
            isLargeScaled ? "w-full max-w-xl mx-auto p-8 border-transparent" : "lg:col-span-5 p-4 bg-slate-50/40 border-slate-200/50"
          } flex flex-col items-center justify-center rounded-2xl border overflow-visible`}>
            {/* The progression donut map container */}
            <div 
              style={{
                transform: `scale(${circularTimerScale / 100})`,
                transformOrigin: "center center",
                transition: "all 0.12s cubic-bezier(0.16, 1, 0.3, 1)",
              }}
              className="relative w-full aspect-square flex items-center justify-center max-w-[280px] md:max-w-[325px]"
            >
              {renderPieChart()}

              {/* Central Text Panel over the Donut Inner hole */}
              <div className="absolute top-[24%] left-[24%] w-[52%] h-[52%] rounded-full flex flex-col items-center justify-center text-center p-2 select-none pointer-events-none leading-tight overflow-hidden">
                {!isDecluttered ? (
                  <>
                    {/* Title of the Period */}
                    <span className={`font-bold text-slate-450 uppercase block whitespace-normal break-words text-center line-clamp-2 leading-tight w-full max-w-full px-1 mb-1 md:mb-1.5 transition-all ${
                      currentPeriod.name.length > 30 
                        ? "text-[6.5px] md:text-[7.2px] tracking-normal" 
                        : currentPeriod.name.length > 20 
                          ? "text-[7.5px] md:text-[8.2px] tracking-wide" 
                          : "text-[8.5px] md:text-[9.5px] tracking-wider"
                    }`}>
                      {currentPeriod.name}
                    </span>

                    {/* Sub-timer Title */}
                    <span className="text-xs md:text-sm font-extrabold text-slate-800 block line-clamp-2 w-full leading-tight mb-1 md:mb-1.5">
                      {activeSubTimer?.name || "Transition Gap"}
                    </span>

                    {/* Countdown of minutes */}
                    <span className="font-mono text-xl md:text-2xl font-extrabold text-indigo-950 tracking-tight">
                      {formatTimeSeconds(subTimerRemainingSeconds)}
                    </span>
                  </>
                ) : (
                  /* Decluttered: Clean Big Countdown Timer, which shows Period and Scheduled time bounds if stopwatch is ON */
                  <div className="flex flex-col items-center justify-center space-y-1 md:space-y-1.5 w-full">
                    {timingMode === "stopwatch" && (
                      <span className={`font-bold text-slate-450 uppercase block whitespace-normal break-words text-center line-clamp-2 leading-tight w-full max-w-full px-1 animate-in fade-in duration-300 ${
                        currentPeriod.name.length > 30 
                          ? "text-[6.5px] md:text-[7.2px] tracking-normal" 
                          : currentPeriod.name.length > 20 
                            ? "text-[7.5px] md:text-[8.2px] tracking-wide" 
                            : "text-[8.5px] md:text-[9.5px] tracking-wider"
                      }`}>
                        {currentPeriod.name}
                      </span>
                    )}

                    <span className={`font-mono font-black text-indigo-950 tracking-tight drop-shadow-2xs animate-pulse leading-none ${
                        timingMode === "stopwatch" ? "text-2xl md:text-3xl lg:text-4xl" : "text-3xl md:text-4xl lg:text-5xl"
                    }`}>
                      {formatTimeSeconds(subTimerRemainingSeconds)}
                    </span>

                    {timingMode === "stopwatch" && (() => {
                      const bound = scheduleBounds[activeIdx];
                      const timeFrame = bound
                        ? `${formatSecondsToHHMMValue(bound.start, kioskIs24Hour)} - ${formatSecondsToHHMMValue(bound.end, kioskIs24Hour)}`
                        : "";
                      return timeFrame ? (
                        <span className="text-[8.5px] md:text-[9.5px] font-semibold text-slate-500 font-mono tracking-tight block truncate w-full leading-none mt-0.5 animate-in fade-in duration-300">
                          {timeFrame}
                        </span>
                      ) : null;
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* Next Up sub-timer or period metadata close to the circle */}
            {!isDecluttered && (
              <div className="w-full mt-3 text-center px-1">
                {nextSubTimer ? (
                  <div className="text-[11px] md:text-sm text-slate-500 font-medium font-sans">
                    Next up:{" "}
                    <span className="font-extrabold text-[#4f46e5]">
                      {nextSubTimer.name}
                    </span>{" "}
                    <span className="text-[9.5px] text-indigo-650 bg-indigo-50 border border-indigo-100 font-mono font-bold px-1.5 py-0.5 rounded ml-1 shrink-0 whitespace-nowrap">
                      {nextSubTimer.duration}m
                    </span>
                  </div>
                ) : nextItemName ? (
                  <div className="text-[11px] md:text-sm text-slate-500 font-medium font-sans">
                    Next up:{" "}
                    <span className="font-extrabold text-slate-750 text-slate-800">
                      {nextItemName}
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400 font-sans">
                    Next up: <span className="italic">End of Schedule</span>
                  </div>
                )}
              </div>
            )}

            {/* All sub-timers of the period with their time length displayed compactly beneath the circle so you see all at once */}
            {!isDecluttered && (
              <div
                id="all-subtimers-list"
                className="w-full mt-3.5 pt-3.5 border-t border-slate-200/50 max-w-[280px]"
              >
                <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-widest block text-center mb-2">
                  All Period Sub-sections (See All)
                </span>
                <div className="flex flex-wrap gap-1.5 justify-center max-h-[140px] overflow-y-auto pr-0.5">
                  {currentPeriod.subTimers.map((sub, idx) => {
                    const subTheme = resolveSubTimerColors(
                      sub.color,
                      sub.textColor,
                    );
                    const isCompleted = idx < activeSubTimerIdx;
                    const isActiveNow = idx === activeSubTimerIdx;

                    return (
                      <div
                        key={`below-circle-all-${sub.id}`}
                        onClick={() => onSubTimerClick(sub, "view")}
                        style={
                          isActiveNow ? { borderColor: subTheme.fill } : undefined
                        }
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] transition-all cursor-pointer border select-none ${
                          isActiveNow
                            ? "bg-indigo-55 bg-indigo-50 border border-indigo-200 font-black text-indigo-950 scale-[1.01] shadow-3xs"
                            : isCompleted
                              ? "bg-slate-50/55 border-transparent text-slate-400 line-through opacity-50"
                              : "bg-white border-slate-100 hover:border-slate-250 text-slate-600"
                        }`}
                        title={`${sub.name} - ${sub.duration} min`}
                      >
                        <span
                          style={{ backgroundColor: subTheme.fill }}
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                        />
                        <span className="truncate max-w-[85px] font-bold">
                          {sub.name}
                        </span>
                        <span className="font-mono text-[8.5px] font-black text-slate-450 shrink-0">
                          {sub.duration}m
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Core Content and Section Breakdown */}
          <div className={`${isLargeScaled ? "w-full max-w-2xl mx-auto space-y-6 pt-24" : "lg:col-span-7 space-y-5"}`}>
            {!isDecluttered && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                    Timeline Overview
                  </span>
                  <span
                    style={
                      resolvedPeriod.bgStyle
                        ? {
                            backgroundColor:
                              resolvedPeriod.bgStyle.backgroundColor + "30",
                            color: resolvedPeriod.textStyle?.color || "#4f46e5",
                            borderColor: resolvedPeriod.borderStyle?.borderColor,
                          }
                        : undefined
                    }
                    className="px-2 py-0.5 bg-indigo-50 text-indigo-700 text-[9px] font-bold uppercase rounded border border-indigo-100 animate-pulse"
                  >
                    LIVE NOW
                  </span>
                </div>
                <h2
                  style={resolvedPeriod.textStyle}
                  className="text-lg md:text-xl font-bold font-sans tracking-tight text-slate-900 leading-snug"
                >
                  {currentPeriod.name}
                </h2>
              </div>
            )}

            {/* Sub-Timer Countdown details */}
            {!isDecluttered && (
              activeSubTimer ? (
                <div
                  style={activeTheme.bgStyle}
                  className={`p-5 rounded-2xl border ${activeTheme.borderClass} ${activeTheme.bgClass} transition-all duration-300 shadow-xs`}
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="space-y-1">
                      <span
                        style={activeTheme.textStyle}
                        className={`text-[10px] font-semibold uppercase tracking-widest opacity-90 ${activeTheme.textClass}`}
                      >
                        Current Sub-Section ({activeSubTimerIdx + 1}/
                        {currentPeriod.subTimers.length})
                      </span>
                      <h3
                        onClick={() => onSubTimerClick(activeSubTimer, "view")}
                        style={activeTheme.textStyle}
                        className={`text-xl font-bold font-sans cursor-pointer hover:underline flex items-center gap-1.5 ${activeTheme.textClass}`}
                      >
                        {activeSubTimer.name}
                      </h3>
                    </div>
                    <span
                      style={
                        activeTheme.textStyle
                          ? {
                              color: activeTheme.textStyle.color,
                              borderColor: `${activeTheme.fill}30`,
                            }
                          : undefined
                      }
                      className="font-mono bg-white px-3 py-1 text-2xl font-bold rounded-xl shadow-xs text-slate-950 flex items-center gap-1 border border-slate-100"
                    >
                      {formatTimeSeconds(subTimerRemainingSeconds)}
                    </span>
                  </div>

                  {activeSubTimer.description && (
                    <p className="mt-3 text-slate-700 text-sm leading-relaxed border-t border-slate-100 pt-2.5 italic">
                      "{activeSubTimer.description}"
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                  No active sub-timers scheduled found for this period. Add timers
                  inside the spreadsheet grid below to activate.
                </div>
              )
            )}

            {/* List of sub-timers in the active period */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                {isDecluttered
                  ? "Period Section Countdown Timeline"
                  : "Period Section Breakdown (Double-click to expand)"}
              </h4>
              <div className={`space-y-2.5 overflow-y-auto pr-1 ${
                isDecluttered ? "max-h-[380px]" : "max-h-[190px]"
              }`}>
                {currentPeriod.subTimers.map((sub, idx) => {
                  const subTheme = resolveSubTimerColors(
                    sub.color,
                    sub.textColor,
                  );
                  const isCompleted = idx < activeSubTimerIdx;
                  const isActiveNow = idx === activeSubTimerIdx;

                  return (
                    <div
                      id={`active-subtimer-row-${sub.id}`}
                      key={sub.id}
                      onDoubleClick={() => onSubTimerClick(sub, "view")}
                      style={isActiveNow ? subTheme.bgStyle : undefined}
                      className={`flex items-center justify-between p-3 rounded-xl transition-all border ${
                        isActiveNow
                          ? `${subTheme.bgClass} ${subTheme.borderClass} ring-2 ring-indigo-500/10 scale-[1.01] shadow-xs`
                          : isCompleted
                            ? "bg-slate-50/55 border-slate-100 opacity-50"
                            : "bg-white border-slate-100 hover:border-slate-200"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          style={
                            subTheme.bgStyle
                              ? { backgroundColor: subTheme.fill }
                              : undefined
                          }
                          className={`w-2.5 h-2.5 rounded-full ${subTheme.bgStyle ? "" : subTheme.accentClass}`}
                        />
                        <div className="min-w-0">
                          <button
                            id={`active-subtimer-name-btn-${sub.id}`}
                            onClick={() => onSubTimerClick(sub, "view")}
                            style={isActiveNow ? subTheme.textStyle : undefined}
                            className={`text-sm font-semibold hover:underline text-left truncate block ${isActiveNow ? subTheme.textClass : "text-slate-800 hover:text-slate-950"}`}
                          >
                            {sub.name}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-medium text-slate-500">
                          {sub.duration} min
                        </span>
                        {isActiveNow ? (
                          <span className="px-2 py-0.5 font-sans bg-slate-900 text-white rounded text-[10px] font-bold animate-pulse">
                            ACTIVE
                          </span>
                        ) : isCompleted ? (
                          <span className="text-[10px] font-sans font-semibold text-slate-400">
                            DONE
                          </span>
                        ) : (
                          <span className="text-[10px] font-sans font-semibold text-slate-400">
                            UPCOMING
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Passing and Next Info */}
            {!isDecluttered && nextItemName && (
              <div className="border-t border-slate-200/60 pt-4 flex justify-between items-center text-xs text-slate-500 font-sans">
                <span className="flex items-center gap-1 font-medium text-slate-400">
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                  Upcoming Session:
                </span>
                <span className="font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                  {nextItemName}
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Pass period transition screen
    if (currentTransition) {
      return (
        <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
          <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center border border-slate-200 shadow-sm animate-pulse mb-6">
            <Volume2 className="w-10 h-10 text-slate-600" />
          </div>

          <span className="px-3 py-1 bg-amber-50 text-amber-850 font-bold text-xs uppercase tracking-widest rounded-full border border-amber-200/80 mb-3">
            TRANSITION / PASSING PERIOD
          </span>

          <h3 className="text-2xl md:text-3xl font-sans font-bold text-slate-900 tracking-tight max-w-lg mb-2">
            {currentTransition.name || "Passing Time"}
          </h3>

          <p className="text-slate-500 text-sm max-w-md mb-6 leading-relaxed">
            Get ready and settle down for the next lesson. Take a stretch or
            relocate to your next period.
          </p>

          <div className="bg-slate-50 border border-slate-200/50 p-6 rounded-2xl w-full max-w-sm mb-4">
            <span className="text-slate-400 text-xs font-semibold uppercase tracking-widest block mb-1">
              Pass Time Left
            </span>
            <div className="font-mono text-4xl font-extrabold text-slate-950 tracking-tight">
              {formatTimeSeconds(periodRemainingSeconds)}
            </div>

            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-4 overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${Math.max(0, Math.min(100, (periodRemainingSeconds / (currentTransition.duration * 60)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {nextItemName && (
            <div className="text-slate-500 text-xs font-medium bg-slate-100/80 border border-slate-200/30 px-3.5 py-1.5 rounded-xl flex items-center gap-1">
              Next Up:{" "}
              <strong className="text-slate-700 font-semibold">
                {nextItemName}
              </strong>
            </div>
          )}
        </div>
      );
    }

    // Outside school hours
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-50/50 rounded-3xl border border-dashed border-slate-200 py-16">
        <div className="w-16 h-16 bg-white border border-slate-200 rounded-full flex items-center justify-center shadow-sm mb-5 text-slate-400">
          <Clock className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-bold text-slate-800 mb-2">
          No Scheduled Sessions Active Now
        </h3>
        <p className="text-slate-500 text-sm max-w-sm leading-relaxed mb-6">
          The school bell schedule hasn't started for the day or has already
          completed. Save your schedule grid or check the daily start times
          below.
        </p>

        <div className="bg-white border border-slate-200/80 px-5 py-4 rounded-2xl font-sans inline-flex items-center gap-3 shadow-xs">
          <Clock className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
            Today's Schedule Times:
          </span>
          <span className="font-mono text-sm font-bold text-slate-800">
            {currentTimeStr}
          </span>
        </div>
      </div>
    );
  };

  // Collapsed View Checkpoint / High-fidelity Kiosk Mode
  if (isCollapsed) {
    // Determine active section name to display
    const activeSectionTitle = currentPeriod
      ? currentPeriod.name
      : currentTransition
        ? currentTransition.name
        : "Outside School Hours";

    // Determine upcoming section name/timer info
    const upNextTitle = nextItemName || "End of Schedule";

    // Formatter for Tabular-Numeric Kiosk Clock
    const formatKioskClock = (
      date: Date,
      showSeconds: boolean,
      is24Hour: boolean,
    ) => {
      const h = date.getHours();
      const m = date.getMinutes();
      const s = date.getSeconds();

      const displayH = is24Hour
        ? h.toString().padStart(2, "0")
        : (h % 12 === 0 ? 12 : h % 12).toString().padStart(2, "0");
      const displayM = m.toString().padStart(2, "0");
      const displayS = showSeconds ? `:${s.toString().padStart(2, "0")}` : "";
      const ampm = is24Hour ? "" : ` ${h >= 12 ? "PM" : "AM"}`;

      return `${displayH}:${displayM}${displayS}${ampm}`;
    };

    // Calculate elapsed vs total remaining for active period/sub-timer
    const activeTotalSecs = activeSubTimer
      ? activeSubTimer.duration * 60
      : currentTransition
        ? currentTransition.duration * 60
        : 300;
    const activeRemainingSecs = activeSubTimer
      ? subTimerRemainingSeconds
      : currentTransition
        ? periodRemainingSeconds
        : 0;
    const progressPercent = Math.max(
      0,
      Math.min(100, 100 - (activeRemainingSecs / activeTotalSecs) * 100),
    );

    // Warning Threshold check (under 2 minutes / 120 seconds left)
    const isUnderWarningThreshold =
      activeRemainingSecs > 0 && activeRemainingSecs <= 120;

    // Helper to format start/end bounds to HH:MM based on is24Hour
    const formatSecondsToHHMM = (
      secondsSinceMidnight: number,
      is24H: boolean,
    ) => {
      const hours = Math.floor(secondsSinceMidnight / 3600) % 24;
      const minutes = Math.floor((secondsSinceMidnight % 3600) / 60);
      const ampm = is24H ? "" : hours >= 12 ? " PM" : " AM";
      const dH = is24H
        ? hours.toString().padStart(2, "0")
        : (hours % 12 === 0 ? 12 : hours % 12).toString().padStart(2, "0");
      const dM = minutes.toString().padStart(2, "0");
      return `${dH}:${dM}${ampm}`;
    };

    // WEATHER ILLUSTRATIONS
    const renderWeatherIllustration = (
      type: "sunny" | "cloudy" | "rainy" | "snowy" | "windy",
    ) => {
      switch (type) {
        case "sunny":
          return (
            <svg
              viewBox="0 0 100 100"
              className="w-14 h-14 text-amber-500 drop-shadow-[0_2px_8px_rgba(245,158,11,0.4)] animate-[spin_12s_linear_infinite]"
            >
              <circle
                cx="50"
                cy="50"
                r="18"
                className="fill-amber-400 stroke-amber-500 stroke-2"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
                <line
                  key={i}
                  x1="50"
                  y1="15"
                  x2="50"
                  y2="5"
                  transform={`rotate(${angle} 50 50)`}
                  className="stroke-amber-500 stroke-[3.5] stroke-linecap-round"
                />
              ))}
            </svg>
          );
        case "cloudy":
          return (
            <svg
              viewBox="0 0 100 100"
              className="w-14 h-14 text-slate-400 drop-shadow-sm"
            >
              <g className="animate-[bounce_3.5s_ease-in-out_infinite]">
                <path
                  d="M 30,65 A 15,15 0 0,1 45,50 A 18,18 0 0,1 75,55 A 15,15 0 1,1 70,80 L 35,80 A 12,12 0 0,1 30,65 Z"
                  className="fill-slate-300 stroke-slate-400 stroke-1"
                />
              </g>
              <g
                className="animate-[bounce_4.5s_ease-in-out_infinite] [animation-delay:1.5s]"
                transform="translate(-8, -4)"
              >
                <path
                  d="M 25,70 A 12,12 0 0,1 37,58 A 15,15 0 0,1 62,62 A 12,12 0 1,1 58,82 L 29,82 A 9,9 0 0,1 25,70 Z"
                  className="fill-slate-100 opacity-90 stroke-slate-200"
                />
              </g>
            </svg>
          );
        case "rainy":
          return (
            <svg viewBox="0 0 100 100" className="w-14 h-14 text-blue-500">
              <path
                d="M 25,50 A 12,12 0 0,1 37,38 A 15,15 0 0,1 62,42 A 12,12 0 1,1 58,62 L 29,62 A 9,9 0 0,1 25,50 Z"
                className="fill-slate-350 stroke-slate-400 stroke-1"
              />
              {[0, 1, 2].map((i) => (
                <line
                  key={i}
                  x1={35 + i * 15}
                  y1="64"
                  x2={31 + i * 15}
                  y2="82"
                  className="stroke-cyan-500 stroke-[3] stroke-linecap-round animate-pulse"
                />
              ))}
            </svg>
          );
        case "snowy":
          return (
            <svg viewBox="0 0 100 100" className="w-14 h-14 text-sky-300">
              <path
                d="M 25,50 A 12,12 0 0,1 37,38 A 15,15 0 0,1 62,42 A 12,12 0 1,1 58,62 L 29,62 A 9,9 0 0,1 25,50 Z"
                className="fill-slate-350 stroke-slate-450 stroke-1"
              />
              {[0, 1, 2].map((i) => (
                <circle
                  key={i}
                  cx={35 + i * 14}
                  cy="72"
                  r="3.5"
                  className="fill-sky-100 stroke-sky-200 stroke-1 animate-[bounce_2s_infinite]"
                  style={{ animationDelay: `${i * 0.4}s` }}
                />
              ))}
            </svg>
          );
        case "windy":
          return (
            <svg viewBox="0 0 100 100" className="w-14 h-14 text-sky-400">
              <path
                d="M 15,40 C 35,40 45,32 55,32 C 65,32 70,39 65,43 C 60,46 50,43 55,36 M 10,55 C 30,55 40,47 50,47 C 60,47 65,54 60,58 C 55,61 45,58 50,51 M 20,70 C 35,70 45,64 55,64"
                className="fill-none stroke-sky-300 stroke-[3.5] stroke-linecap-round animate-pulse"
              />
            </svg>
          );
        default:
          return null;
      }
    };

    // EMBLEM VECTOR ASSETS
    const renderEmblemVector = (
      type: "shield" | "atom" | "book" | "terminal" | "sports",
    ) => {
      switch (type) {
        case "shield":
          return (
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-indigo-400">
              <path
                d="M50 85 C80 75, 85 45, 85 20 L50 10 L15 20 C15 45, 20 75, 50 85 Z"
                className="fill-indigo-900 stroke-indigo-400 stroke-2"
              />
              <path
                d="M50 78 C73 70, 78 45, 78 24 L50 16 L22 24 C22 45, 27 70, 50 78 Z"
                className="fill-indigo-950 stroke-indigo-500/40 stroke-1"
              />
              <line
                x1="50"
                y1="16"
                x2="50"
                y2="78"
                className="stroke-indigo-500/60 stroke-1.5"
              />
              <line
                x1="22"
                y1="47"
                x2="78"
                y2="47"
                className="stroke-indigo-500/60 stroke-1.5"
              />
              <circle cx="36" cy="34" r="3" className="fill-amber-400" />
              <circle cx="64" cy="34" r="3" className="fill-amber-400" />
              <path
                d="M40 64 C45 61, 55 61, 60 64 L60 56 C55 53, 45 53, 40 56 Z"
                className="fill-white stroke-indigo-300 stroke-1"
              />
            </svg>
          );
        case "atom":
          return (
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-cyan-400">
              <ellipse
                cx="50"
                cy="50"
                rx="42"
                ry="14"
                transform="rotate(30 50 50)"
                className="fill-none stroke-cyan-400 stroke-2 opacity-80"
              />
              <ellipse
                cx="50"
                cy="50"
                rx="42"
                ry="14"
                transform="rotate(90 50 50)"
                className="fill-none stroke-indigo-400 stroke-2 opacity-80"
              />
              <ellipse
                cx="50"
                cy="50"
                rx="42"
                ry="14"
                transform="rotate(150 50 50)"
                className="fill-none stroke-violet-400 stroke-2 opacity-80"
              />
              <circle
                cx="50"
                cy="50"
                r="9"
                className="fill-indigo-950 stroke-white stroke-1.5"
              />
              <circle cx="48" cy="48" r="3" className="fill-cyan-300" />
              <circle cx="52" cy="51" r="2.5" className="fill-violet-300" />
            </svg>
          );
        case "book":
          return (
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-emerald-400">
              <path
                d="M50 82 C50 82, 35 78, 12 85 L12 25 C35 15, 50 22, 50 22 C50 22, 65 15, 88 25 L88 85 C65 78, 50 82, 50 82 Z"
                className="fill-emerald-900 stroke-emerald-500 stroke-2"
              />
              <path
                d="M50 78 C50 78, 35 74, 15 80 L15 22 C35 15, 50 20, 50 20 C50 20, 65 15, 85 22 L85 80 C65 74, 50 78, 50 78 Z"
                className="fill-yellow-50 stroke-yellow-100"
              />
              <path
                d="M50 20 L50 85 L54 81 L58 85 L58 20 Z"
                className="fill-red-500"
              />
              <line
                x1="22"
                y1="36"
                x2="42"
                y2="36"
                className="stroke-slate-350 stroke-1"
              />
              <line
                x1="22"
                y1="46"
                x2="42"
                y2="46"
                className="stroke-slate-350 stroke-1"
              />
              <line
                x1="22"
                y1="56"
                x2="38"
                y2="56"
                className="stroke-slate-350 stroke-1"
              />
              <line
                x1="58"
                y1="36"
                x2="78"
                y2="36"
                className="stroke-slate-350 stroke-1"
              />
              <line
                x1="58"
                y1="46"
                x2="74"
                y2="46"
                className="stroke-slate-350 stroke-1"
              />
              <line
                x1="58"
                y1="56"
                x2="78"
                y2="56"
                className="stroke-slate-350 stroke-1"
              />
            </svg>
          );
        case "terminal":
          return (
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-slate-300">
              <rect
                x="10"
                y="18"
                width="80"
                height="56"
                rx="6"
                className="fill-slate-800 stroke-slate-500 stroke-2"
              />
              <rect
                x="16"
                y="24"
                width="68"
                height="44"
                rx="3"
                className="fill-slate-950 stroke-emerald-400 stroke-1.5"
              />
              <path
                d="M38 74 L62 74 L66 84 L34 84 Z"
                className="fill-slate-700"
              />
              <path
                d="M22 34 L27 38 L22 42"
                className="fill-none stroke-emerald-400 stroke-2 stroke-linecap-round"
              />
              <rect
                x="30"
                y="40"
                width="8"
                height="2.5"
                className="fill-emerald-400 animate-pulse"
              />
            </svg>
          );
        case "sports":
          return (
            <svg viewBox="0 0 100 100" className="w-12 h-12 text-rose-500">
              <path
                d="M20 50 C20 15, 40 10, 50 18 C60 10, 80 15, 80 50 C80 75, 50 88, 50 88 C50 88, 20 75, 20 50 Z"
                className="fill-amber-600 stroke-amber-500 stroke-2"
              />
              <path
                d="M26 50 C26 23, 42 18, 50 25 C58 18, 74 23, 74 50 C74 70, 50 82, 50 82 C50 82, 26 70, 26 50 Z"
                className="fill-rose-950 stroke-rose-450 stroke-1"
              />
              <path
                d="M50 30 C53 38, 59 42, 59 47 C59 52, 50 56, 50 56 C50 56, 41 52, 41 47 C41 42, 47 38, 50 30 Z"
                className="fill-amber-400 animate-pulse"
              />
              <polygon
                points="50,58 52,62 57,62 53,65 55,70 50,67 45,70 47,65 43,62 48,62"
                className="fill-yellow-300"
              />
            </svg>
          );
        default:
          return null;
      }
    };

    const hasLeftBlock =
      kioskShowCountdown ||
      kioskShowWeather ||
      (kioskShowAnnouncements && kioskAnnouncements.length > 0);
    const hasRightBlock =
      kioskShowGridBoard ||
      (kioskShowCustomWidgets && kioskCustomWidgets.length > 0);

    const leftColSpan = hasRightBlock ? "lg:col-span-7" : "lg:col-span-12";
    const rightColSpan = hasLeftBlock ? "lg:col-span-5" : "lg:col-span-12";

    return (
      <div
        id="collapsed-kiosk-view"
        style={{ backgroundColor: isDay ? "#FAF9F5" : "#070C18" }}
        className={`rounded-3xl border transition-all duration-350 relative overflow-hidden font-sans ${
          isDay
            ? "border-slate-200/90 text-slate-800 shadow-xl"
            : "border-slate-850 text-slate-100 shadow-2xl"
        } p-6 md:p-8 ${
          isGlitched ? "overflow-hidden mosh-container-glitched" : ""
        } ${
          isGlitched && glitchEffects.includes("flicker") ? "mosh-flicker-glitched" : ""
        } ${
          isGlitched && glitchEffects.includes("scanlines") ? "mosh-overlay-scanlines" : ""
        } ${
          isGlitched && glitchEffects.includes("noise") ? "mosh-noise-overlay" : ""
        }`}
      >
        {/* Animated dynamic rainbow outline and floating badge for period start/end alarm */}
        {showRainbowFlash && (
          <div className="absolute inset-0 border-[6px] border-transparent rounded-3xl pointer-events-none z-50 animate-[pulse_1.5s_infinite]" style={{
            backgroundImage: `linear-gradient(${isDay ? '#FAF9F5' : '#070C18'}, ${isDay ? '#FAF9F5' : '#070C18'}), linear-gradient(to right, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #6366f1, #a855f7)`,
            backgroundOrigin: 'border-box',
            backgroundClip: 'padding-box, border-box',
          }} />
        )}
        {showRainbowFlash && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-blue-500 to-purple-500 text-white font-bold text-xs px-4 py-1.5 rounded-full shadow-lg z-50 flex items-center gap-2 animate-bounce">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            <span>PERIOD TRANSITION IN PROGRESS</span>
          </div>
        )}

        {/* Subtle grid background accent */}
        <div
          className={`absolute inset-0 bg-[linear-gradient(to_right,rgba(30,41,59,0.08)_1px,transparent_1px),linear-gradient(to_bottom,rgba(30,41,59,0.08)_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] pointer-events-none ${
            isDay
              ? "[mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_60%,transparent_100%)] opacity-70"
              : "bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] opacity-30 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]"
          }`}
        />

                {/* Unified Combined Header: Brand Identity, App Actions, Real Local Time, and Kiosk Utilities */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 md:p-8 space-y-6 mb-8 relative z-[85] max-w-7xl mx-auto flex flex-col font-sans">
          
          {/* ROW 1: Brand Identifier & Focus Mode Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              {/* Logo Emblem Layout */}
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center border border-slate-200 bg-[#F8FAFC] shadow-2xs overflow-hidden shrink-0">
                {customLogo ? (
                  customLogo.dataUrl ? (
                    <img
                      src={customLogo.dataUrl}
                      alt="Tee BB Logo"
                      className="w-full h-full object-cover bg-white"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-indigo-950 border border-indigo-900 text-indigo-300 flex flex-col items-center justify-center text-[9px] font-black shrink-0">
                      {customLogo.fileType === "application/pdf" ? "PDF" : "HEIC"}
                    </div>
                  )
                ) : (
                  <div className="w-full h-full bg-indigo-600 text-white flex items-center justify-center font-bold">
                    <Bell className="w-6 h-6" />
                  </div>
                )}
              </div>

              {/* Title Block with custom pencil updates */}
              {isEditingBrand ? (
                <div className="flex flex-col gap-1.5 min-w-[240px] md:min-w-[325px]">
                  <input
                    type="text"
                    value={tempBrandTitle}
                    onChange={(e) => setTempBrandTitle(e.target.value)}
                    className="px-3 py-1 bg-slate-50 border border-slate-200 focus:border-indigo-505 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none w-full font-sans"
                    placeholder="Tee BB (Tee Broadcast Board)"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }
                      if (e.key === "Escape") {
                        setIsEditingBrand(false);
                      }
                    }}
                    autoFocus
                  />
                  <input
                    type="text"
                    value={tempBrandSubtitle}
                    onChange={(e) => setTempBrandSubtitle(e.target.value)}
                    className="px-3 py-1 bg-slate-50 border border-slate-205 focus:border-indigo-555 focus:bg-white rounded-xl text-[10px] font-medium text-slate-600 outline-none w-full font-sans"
                    placeholder="Pristine physical segment tracking & countdown maps"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }
                      if (e.key === "Escape") {
                        setIsEditingBrand(false);
                      }
                    }}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }}
                      className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setIsEditingBrand(false)}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-705 rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-0.5 group">
                  <h1 className="text-xl md:text-2xl font-black font-sans tracking-tight text-slate-900 flex items-center gap-2 select-none uppercase">
                    <span className={isGlitched && glitchEffects.includes("chromatic") ? "mosh-text-glitched" : ""}>
                      {brandTitle.startsWith("Tee ") ? `Tee ${currentActiveWorkspace}` : brandTitle}
                    </span>
                    <button
                      onClick={() => {
                        setTempBrandTitle(brandTitle.startsWith("Tee ") ? `Tee ${currentActiveWorkspace}` : brandTitle);
                        setTempBrandSubtitle(brandSubtitle);
                        setIsEditingBrand(true);
                      }}
                      className="p-1 rounded bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-indigo-655 transition-colors cursor-pointer"
                      title="Edit Brand Title and Description"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </h1>
                  <p className="text-xs text-slate-450 font-medium select-none">
                    {brandSubtitle}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ROW 2: Perfect Horizontally Aligned Buttons Toolbar directly reproducing the screenshots */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 w-full select-none">
            <div className="flex flex-wrap items-center gap-2.5 font-sans">
              
              {/* 1. Mosh/Glitch Trigger (Bolt) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => setIsGlitched?.(!isGlitched)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer shadow-3xs flex items-center justify-center ${
                    isGlitched
                      ? "bg-[#EF103B]/10 border-rose-350 text-[#EF103B] font-black"
                      : "bg-white hover:bg-slate-50 text-slate-555 border-slate-205 hover:text-slate-800"
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Glitch
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 2. Random Glitch Effects (Sparkles) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => {
                    if (!isGlitched) {
                      setIsGlitched?.(true);
                    }
                    onRandomGlitch?.();
                  }}
                  className="p-3 bg-[#FFF1F2] border border-[#FECDD3] hover:bg-[#FFE4E6] text-[#E11D48] rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Sparkles
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 3. Theme Day/Night segment switcher */}
              <div className="relative group flex items-center justify-center shrink-0">
                <div className="p-1 rounded-[1.25rem] bg-[#F1F5F9] border border-slate-200/50 flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setKioskThemeMode("day")}
                    className={`px-4.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                      isDay
                        ? "bg-white text-slate-900 shadow-sm font-extrabold"
                        : "text-slate-555 hover:text-slate-855"
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>Day</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setKioskThemeMode("night")}
                    className={`px-4.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                      !isDay
                        ? "bg-white text-slate-900 shadow-sm font-extrabold"
                        : "text-slate-555 hover:text-slate-855"
                    }`}
                  >
                    <Moon className="w-4 h-4 text-violet-500" />
                    <span>Night</span>
                  </button>
                </div>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Day Night
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 4. Single Combined Square Eye Button (Eye/EyeOff) - Red when OFF, Green when ON */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={handleToggleDeclutter}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer shadow-3xs flex items-center justify-center ${
                    isDecluttered
                      ? "bg-emerald-50 hover:bg-emerald-100/90 border-emerald-250 text-emerald-600 shadow-inner"
                      : "bg-red-50 hover:bg-red-100/90 border-red-200 text-red-600"
                  }`}
                  title={isDecluttered ? "Standard Mode" : "Focus Mode"}
                >
                  {isDecluttered ? (
                    <Eye className="w-4 h-4 shrink-0 transition-transform duration-200 hover:scale-110" />
                  ) : (
                    <EyeOff className="w-4 h-4 shrink-0 transition-transform duration-200 hover:scale-110" />
                  )}
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className={`text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase whitespace-nowrap leading-none font-sans border shadow-md ${
                    isDecluttered
                      ? "bg-emerald-100 border-emerald-250 text-emerald-800"
                      : "bg-red-100 border-red-200 text-red-700"
                  }`}>
                    {isDecluttered ? "Focus Mode: ON" : "Focus Mode: OFF"}
                  </div>
                  <div className={`w-1.5 h-1.5 border-r border-b rotate-45 -mt-[4px] ${
                    isDecluttered
                      ? "bg-emerald-100 border-emerald-250"
                      : "bg-red-100 border-red-200"
                  }`} />
                </div>
              </div>

              {/* 5. Display Scale Segment Switcher as an elegant cycle button */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const scales = [100, 120, 140, 160] as const;
                    const nextIndex = (scales.indexOf(circularTimerScale) + 1) % scales.length;
                    const nextVal = scales[nextIndex];
                    setCircularTimerScale(nextVal);
                    setKioskTextScale(nextVal / 100);
                  }}
                  className="px-4.5 py-3.5 bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[10px] font-extrabold uppercase tracking-widest rounded-2xl transition-all cursor-pointer shadow-3xs text-center flex items-center gap-1.5 animate-all"
                >
                  <span className="text-slate-500 font-bold">DISPLAY SCALE:</span>
                  <span className="font-extrabold text-blue-800">{circularTimerScale}%</span>
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Display Scale
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 6. Advanced Drawer Trigger Button (Sliders) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => setShowAdvancedKioskControls(!showAdvancedKioskControls)}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-center cursor-pointer shadow-3xs ${
                    showAdvancedKioskControls
                      ? "bg-[#EF103B]/10 border-[#EF103B]/30 text-[#EF103B]"
                      : "bg-[#FFF1F2] border-[#FECDD3] hover:bg-[#FFE4E6] text-[#E11D48]"
                  }`}
                >
                  <Sliders className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Settings
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 7. Share Action Button (Share2) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={onShareSchedule}
                  className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-500 border border-slate-205 rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Share Link
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 8. Fullscreen Presentation Button (Maximize2) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={handleToggleFullscreen}
                  className="p-3 bg-white border border-slate-205 hover:bg-rose-50/40 text-[#EF103B] hover:text-[#D90B32] rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Maximize2 className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Fullscreen
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>
            </div>

            {/* Right Side Groups: Premium Workspace Dropdown Capsule & System Time Box aligned on the identical baseline */}
            <div className="flex flex-wrap items-center gap-3 ml-auto sm:ml-0 font-sans">
              
              {/* 9. Premium red workspace selector button with neobrutalist drop shadow as shown in screenshot */}
              <div className="relative group font-sans shrink-0">
                <button
                  type="button"
                  id="andromeda-workspace-dropdown-btn-unified-kiosk"
                  onClick={() => setActiveDropdown(activeDropdown === 'workspace' ? null : 'workspace')}
                  className="relative px-5 py-3.5 bg-[#EF103B] hover:bg-[#D90B32] border-2 border-slate-900 rounded-[2.25rem] text-xs font-black text-white flex items-center justify-between gap-3.5 cursor-pointer transition-all hover:-translate-y-0.5 active:translate-y-0.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] select-none"
                >
                  <span className="flex items-center gap-2 leading-none whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-emerald-450 shrink-0 shadow-xs animate-pulse" />
                    Workspace: {currentActiveWorkspace}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-white shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Workspace
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>

                <AnimatePresence>
                  {activeDropdown === 'workspace' && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute right-0 mt-3 w-64 rounded-2xl bg-slate-950 border-2 border-slate-800 text-left z-[110] overflow-hidden shadow-2xl p-2 select-none text-white font-sans text-xs"
                    >
                      <div className="px-2 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-1.5 font-sans">
                        Select Environment
                      </div>
                      
                      {([
                        { name: 'Timeline', desc: 'Build and manage the schedule' },
                        { name: 'Presentation', desc: 'Display and interact with the board' },
                        { name: 'Mosh', desc: 'Optional visual effect layer' }
                      ] as const).map(({ name, desc }) => (
                        <button
                          key={`workspace-opt-kiosk-${name}`}
                          type="button"
                          onClick={() => {
                            handleChangeWorkspace(name);
                            setActiveDropdown(null);
                          }}
                          className={`w-full text-left px-2.5 py-2.5 rounded-lg text-xs font-bold transition-all flex flex-col gap-0.5 cursor-pointer ${
                            currentActiveWorkspace === name ? 'bg-[#EF103B] text-white font-black' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span>{name}</span>
                            {currentActiveWorkspace === name && <span className="text-[10px]">✓</span>}
                          </div>
                          <span className={`text-[9px] font-normal leading-tight ${currentActiveWorkspace === name ? 'text-rose-101' : 'text-slate-400'}`}>
                            {desc}
                          </span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 10. Monospace Kiosk Clock Box in line as seen in screenshot */}
              <div className="px-4.5 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-[1.5rem] flex items-center justify-center min-w-[140px] shadow-3xs select-none shrink-0 h-[48px] relative group">
                <span className="font-mono text-base font-bold text-slate-800 tracking-tight whitespace-nowrap">
                  {currentTimeStr}
                </span>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none font-sans">
                    Day and Time
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>
            </div>
          </div>

          {/* ROW 4 (Collapsible Options Tray): Advanced Utilities Drawer (Automation, Stopwatch etc.) */}
          {showAdvancedKioskControls && (
            <div className="p-5 bg-slate-50 border border-slate-205 rounded-2xl flex flex-wrap gap-6 items-stretch w-full animate-in slide-in-from-top-2 duration-200">
              
              {/* Automation Status */}
              <div className="flex flex-col gap-2 justify-between min-w-[200px]">
                <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 font-sans select-none">
                  AUTOMATION SETTINGS
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {!isScheduleRunning ? (
                    <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-805 border border-amber-200 px-2.5 py-1.5 rounded-lg text-[10px] font-bold animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span>Scheduler Paused</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-250 px-2.5 py-1.5 rounded-lg text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Scheduler Running</span>
                    </span>
                  )}

                  <button
                    onClick={() => {
                      const nextMode = timingMode === "stopwatch" ? "wall-clock" : "stopwatch";
                      setTimingMode(nextMode);
                      try { localStorage.setItem("bell_schedule_timing_mode", nextMode); } catch {}
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all border shrink-0 cursor-pointer ${
                      timingMode === "stopwatch"
                        ? "bg-indigo-600 text-white border-indigo-705"
                        : "bg-white text-slate-705 border-slate-205 hover:bg-slate-50"
                    }`}
                  >
                    Auto Advance: {timingMode === "stopwatch" ? "ON (Stopwatch)" : "OFF (Wall-clock)"}
                  </button>
                </div>
              </div>

              {/* Stopwatch Timing Controls */}
              {timingMode === "stopwatch" && (
                <div className="flex flex-col gap-2 justify-between border-l border-slate-200/80 pl-6 font-sans">
                  <span className="text-[9.5px] font-black uppercase tracking-widest text-[#0F172A]/70 font-sans select-none font-sans">
                    SEQUENCE TIMELINE CONTROLS
                  </span>
                  <div className="flex items-center gap-1.5 bg-white border border-slate-205 rounded-lg p-1 shadow-3xs">
                    <button
                      onClick={() => setStopwatchIsPlaying(!stopwatchIsPlaying)}
                      className={`p-1.5 rounded-md transition-all cursor-pointer ${
                        stopwatchIsPlaying ? "text-amber-505 hover:bg-amber-50" : "text-emerald-500 hover:bg-emerald-50"
                      }`}
                      title={stopwatchIsPlaying ? "Pause Stopwatch Sequence" : "Start Stopwatch Sequence"}
                    >
                      {stopwatchIsPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    </button>
                    <div className="w-px h-4.5 bg-slate-200" />
                    <button
                      onClick={onRegressStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-slate-555 rounded-md transition-all cursor-pointer"
                      title="Step back to previous segment"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      onClick={onAdvanceStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-indigo-600 rounded-md transition-all cursor-pointer"
                      title="Skip forward to next segment"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <div className="w-px h-4.5 bg-slate-200" />
                    <button
                      onClick={onResetStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-slate-405 hover:text-red-500 rounded-md transition-all cursor-pointer"
                      title="Reset stopwatch timeline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Screen Display mode triggers */}
              <div className="flex flex-col gap-2 justify-between border-l border-slate-200/80 pl-6 min-w-[200px] font-sans">
                <span className="text-[9.5px] font-black uppercase tracking-widest text-[#0F172A]/70 font-sans select-none">
                  DISPLAY TACTICS
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleToggleFullscreen}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      isFullscreen ? "bg-amber-100 text-amber-805 border-amber-200" : "bg-white text-slate-755 border-slate-205 hover:bg-slate-50"
                    }`}
                  >
                    Fullscreen visual countdown
                  </button>
                  <button
                    onClick={handleToggleDeclutter}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      isDecluttered ? "bg-emerald-100 text-emerald-800 border-emerald-250" : "bg-white text-slate-700 border-slate-205 hover:bg-slate-50"
                    }`}
                  >
                    Focus Mode (Declutter UI)
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end pt-2 border-t border-slate-100 font-sans">
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="flex items-center gap-2 px-3.5 py-1.5 border border-slate-205 bg-slate-50 hover:bg-slate-101 text-slate-700 text-xs font-bold font-sans rounded-xl cursor-pointer transition-all"
            >
              <ChevronUp className={`w-3.5 h-3.5 transition-transform duration-250 ${isCollapsed ? "rotate-180 text-amber-400" : "text-indigo-505"}`} />
              <span>${isCollapsed ? "Expand View" : "Collapse View"}</span>
            </button>
          </div>
        </div>

{/* 2. MAIN BENTO GRID KIOSK LAYOUT - REARRANGABLE & SNAP TO GRID */}
        {true ? (
          <>

            {/* COLLAPSIBLE KIOSK ADJUSTMENTS TOOLBAR (Merged cleanly into main toolbar above) */}

          {/* Master Consolidated Workspace Control desk */}
          <div className="mb-6 relative font-sans text-white z-50">
            <div 
              className={`flex flex-col lg:flex-row gap-4 items-center justify-between mb-4 rounded-2xl border-2 shadow-2xl select-none relative transition-all duration-300 ${
                isRearrangingToolbar 
                  ? "pt-8.5 pb-4 px-3.5" 
                  : "p-3.5"
              } ${
                isDay
                  ? "bg-white border-slate-900 text-slate-950"
                  : "bg-slate-905 bg-slate-950 border-slate-800 text-white"
              }`}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3.5 w-full lg:w-auto justify-start">
                {/* Brand label */}
                <div className={`flex items-center gap-2 flex-wrap justify-start ${isRearrangingToolbar ? "pb-1" : ""}`}>
                  <span className={`text-[14px] font-black tracking-wider uppercase select-none flex items-center gap-1 ${
                    isDay ? "text-indigo-950" : "text-[#FF8DA1]"
                  }`}>
                    Presentation Tools
                  </span>
                  
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isRearrangingToolbar;
                      setIsRearrangingToolbar(next);
                      if (next) {
                        setSelectedToolbarButton(toolbarButtonsOrder[0] || 'add-widgets');
                        setActiveDropdown(null);
                        showAlertNotification?.("🧩 Rearrange mode active! Choose a button, drag/drop or click ◀ / ▶ (or use Left/Right arrow keys) to swap positions!");
                      } else {
                        setSelectedToolbarButton(null);
                        showAlertNotification?.("🔒 Reordering locked!");
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[9.5px] font-extrabold tracking-wide transition-all uppercase flex items-center gap-1 cursor-pointer ${
                      isRearrangingToolbar
                        ? "bg-amber-500 text-slate-950 ring-2 ring-amber-400 font-black animate-pulse"
                        : isDay
                        ? "bg-slate-100/80 hover:bg-slate-200 text-slate-700 hover:text-slate-950 border border-slate-300"
                        : "bg-slate-900/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800"
                    }`}
                    title="Toggle toolbar button rearrangement and selection flow"
                  >
                    <span>{isRearrangingToolbar ? "🔒 Lock Order" : "🧩 Rearrange Tools"}</span>
                  </button>

                  <div className={`h-5 w-px ${isDay ? "bg-slate-300" : "bg-rose-900/20"}`} />
                </div>

                {/* Dropdowns row controls */}
                <div className={`flex flex-wrap items-center gap-x-2.5 w-full lg:w-auto justify-start ${
                  isRearrangingToolbar ? "gap-y-7 pt-2.5" : "gap-y-2"
                }`}>
                  
                  {/* CREATE OBJECT DROPDOWN BUTTON */}
                  <div
                    style={{ order: toolbarButtonsOrder.indexOf('add-widgets') }}
                    draggable={isRearrangingToolbar}
                    onDragStart={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.dataTransfer.setData("text/plain", 'add-widgets');
                      setSelectedToolbarButton('add-widgets');
                    }}
                    onDragOver={(e) => {
                      if (isRearrangingToolbar) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId && draggedId !== 'add-widgets') {
                        setToolbarButtonsOrder(prev => {
                          const fromIndex = prev.indexOf(draggedId);
                          const toIndex = prev.indexOf('add-widgets');
                          if (fromIndex === -1 || toIndex === -1) return prev;
                          const next = [...prev];
                          const [moved] = next.splice(fromIndex, 1);
                          next.splice(toIndex, 0, moved);
                          return next;
                        });
                        showAlertNotification?.(`🥞 Swapped toolbar positions.`);
                      }
                    }}
                    onClick={() => {
                      if (isRearrangingToolbar) {
                        setSelectedToolbarButton('add-widgets');
                      }
                    }}
                    className={`relative rounded-2xl transition-all ${
                      isRearrangingToolbar
                        ? `border border-dashed p-1 cursor-grab active:cursor-grabbing ${
                            selectedToolbarButton === 'add-widgets'
                              ? "border-amber-400 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.03]"
                              : "border-slate-700 hover:border-slate-500 bg-slate-900/10"
                          }`
                        : "relative"
                    }`}
                  >
                     {isRearrangingToolbar && (
                       <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-950 px-1 py-0.5 rounded-md border border-slate-750 text-[8px] font-mono select-none z-10 opacity-90 text-white">
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('add-widgets', 'left');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Left (ArrowLeft)"
                         >
                           ◀
                         </button>
                         <span className="text-[7px] text-slate-400 font-extrabold px-0.5 uppercase tracking-tighter">Widgets</span>
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('add-widgets', 'right');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Right (ArrowRight)"
                         >
                           ▶
                         </button>
                       </div>
                     )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isRearrangingToolbar) {
                          setSelectedToolbarButton('add-widgets');
                          return;
                        }
                        setActiveDropdown(activeDropdown === 'create' ? null : 'create');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer transition-all shadow-xs ${
                        isDay
                          ? "bg-indigo-700 border-indigo-900"
                          : "bg-[#EF103B] border-rose-800"
                      } ${
                        (isRearrangingToolbar && selectedToolbarButton === 'add-widgets')
                          ? 'ring-2 ring-amber-400 border-amber-400'
                          : activeDropdown === 'create' ? 'ring-2 ring-indigo-400' : ''
                      }`}
                    >
                      <span>⊕ Add Widgets</span>
                      <ChevronDown className="w-3 h-3 text-white" />
                    </button>

                    <AnimatePresence>
                      {activeDropdown === 'create' && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute left-0 mt-2 w-56 max-w-[calc(100vw-32px)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2 select-none text-left z-50 overflow-hidden"
                        >
                          <div className="px-2.5 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-1.5">
                            Spawn Widgets
                          </div>
                          
                          <button
                            type="button"
                            onClick={() => {
                              const id = `obj-card-${Date.now()}`;
                              const newObj: KioskCanvasObject = {
                                id,
                                type: 'individual-card',
                                x: Math.round(-canvasPanX + 220 + (kioskObjects.length * 40) % 250),
                                y: Math.round(-canvasPanY + 160 + (kioskObjects.length * 45) % 180),
                                width: 330,
                                height: 190,
                                title: "STICKY MSG",
                                content: "Click directly on this text to edit inline! Highlight or select any segment of text, then use the font tool bar within this object to change fonts, text size, and hex color instantly.",
                                bgColor: "#FF8DA1",
                                color: "#FF8DA1",
                                fontFamily: "monospace",
                                fontSize: 13,
                                fontWeight: "normal",
                                fontStyle: "normal",
                                toolbarMinimized: false
                              };
                              setKioskObjects(prev => [...prev, newObj]);
                              setActiveSelectedObjId(id);
                              setActiveDropdown(null);
                              showAlertNotification?.("Spawned a customizable Sticky Msg! Click on it to edit inline.");
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Sticky Msg Note</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('countdown');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Countdown Timer</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('weather');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Weather Station</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('timetable');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Live Timetable Book</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('bulletins-list');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Bulletins Headlines</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('custom-widget');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Custom User Widget</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('webpage');
                              setActiveDropdown(null);
                              showAlertNotification?.("Spawned a sandboxed Web Browser card!");
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>Webpage Browser</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('gimp-whiteboard');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-[#FF8DA1] bg-rose-950/20 hover:bg-rose-900/45 text-left px-2.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <span>GIMP Photo Editor & Paint</span>
                          </button>

                          {/* --- NEW CORE PERSISTENT ENVIRONMENT OBJECTS --- */}
                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('clock');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Digital Wall Clock</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('current-activity');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>Current Activity Monitor</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('presentation-title');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                            <span>Presentation Title Card</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              handleAddNewObject('media');
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center gap-2 cursor-pointer"
                          >
                            <PlayCircle className="w-3.5 h-3.5 text-sky-400" />
                            <span>Media Player & Embed</span>
                          </button>

                          <div className="h-px bg-slate-800 my-1 font-sans" />

                          <button
                            type="button"
                            onClick={() => {
                              let teetimeUrl = "https://teepartytime.github.io/TeeTime/?";
                              try {
                                const exportData = exportToTeeTime(items);
                                const encoded = encodeShareData(exportData);
                                if (encoded) {
                                  teetimeUrl = `https://teepartytime.github.io/TeeTime/?share=${encoded}`;
                                }
                              } catch (e) {
                                console.error("Failed to pre-serialize TeeTime link:", e);
                              }
                              
                              const id = `obj-teetime-${Date.now()}`;
                              const newObj: KioskCanvasObject = {
                                id,
                                type: 'webpage',
                                x: Math.round(-canvasPanX + 150 + (kioskObjects.length * 40) % 250),
                                y: Math.round(-canvasPanY + 120 + (kioskObjects.length * 45) % 180),
                                width: 580,
                                height: 480,
                                title: "TeeTime External Board",
                                content: teetimeUrl,
                                bgColor: "#FFF1F2",
                                color: "#EF103B",
                                toolbarMinimized: false
                              };
                              setKioskObjects(prev => [...prev, newObj]);
                              setActiveSelectedObjId(id);
                              setActiveDropdown(null);
                              showAlertNotification?.("Successfully linked TeeTime Object!");
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-black text-[#FF8DA1] bg-rose-950/65 hover:bg-rose-900 hover:text-white transition-all flex items-center gap-2 cursor-pointer font-sans"
                          >
                            <span>TeeTime Board Link</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>


                  {/* PAINTMode AND TOOLS DROPDOWN BUTTON */}
                  <div
                    style={{ order: toolbarButtonsOrder.indexOf('workspace-mode') }}
                    draggable={isRearrangingToolbar}
                    onDragStart={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.dataTransfer.setData("text/plain", 'workspace-mode');
                      setSelectedToolbarButton('workspace-mode');
                    }}
                    onDragOver={(e) => {
                      if (isRearrangingToolbar) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId && draggedId !== 'workspace-mode') {
                        setToolbarButtonsOrder(prev => {
                          const fromIndex = prev.indexOf(draggedId);
                          const toIndex = prev.indexOf('workspace-mode');
                          if (fromIndex === -1 || toIndex === -1) return prev;
                          const next = [...prev];
                          const [moved] = next.splice(fromIndex, 1);
                          next.splice(toIndex, 0, moved);
                          return next;
                        });
                        showAlertNotification?.(`🥞 Swapped toolbar positions.`);
                      }
                    }}
                    onClick={() => {
                      if (isRearrangingToolbar) {
                        setSelectedToolbarButton('workspace-mode');
                      }
                    }}
                    className={`relative font-sans animate-fade-in rounded-2xl transition-all ${
                      isRearrangingToolbar
                        ? `border border-dashed p-1 cursor-grab active:cursor-grabbing ${
                            selectedToolbarButton === 'workspace-mode'
                              ? "border-amber-400 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.03]"
                              : "border-slate-700 hover:border-slate-500 bg-slate-900/10"
                          }`
                        : "relative"
                    }`}
                  >
                     {isRearrangingToolbar && (
                       <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-950 px-1 py-0.5 rounded-md border border-slate-750 text-[8px] font-mono select-none z-10 opacity-90 text-white">
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('workspace-mode', 'left');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Left (ArrowLeft)"
                         >
                           ◀
                         </button>
                         <span className="text-[7px] text-slate-400 font-extrabold px-0.5 uppercase tracking-tighter">Modes</span>
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('workspace-mode', 'right');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Right (ArrowRight)"
                         >
                           ▶
                         </button>
                       </div>
                     )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isRearrangingToolbar) {
                          setSelectedToolbarButton('workspace-mode');
                          return;
                        }
                        setActiveDropdown(activeDropdown === 'paint' ? null : 'paint');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black text-white hover:opacity-90 flex items-center gap-2 cursor-pointer transition-all shadow-xs ${
                        isDay
                          ? "bg-indigo-700 border-indigo-900"
                          : "bg-[#EF103B] border-rose-800"
                      } ${
                        (isRearrangingToolbar && selectedToolbarButton === 'workspace-mode')
                          ? 'ring-2 ring-amber-400 border-amber-400'
                          : activeDropdown === 'paint' ? 'ring-2 ring-indigo-400' : ''
                      }`}
                    >
                      <span>workspace mode desk</span>
                      <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md shrink-0 ${
                        isDay ? "bg-indigo-950/45" : "bg-rose-950/60"
                      }`}>
                        <Hand 
                          className={`w-3.5 h-3.5 transition-all ${paintMode === 'pan' ? 'text-white scale-110 drop-shadow-[0_0_4px_rgba(255,255,255,0.8)]' : 'text-pink-200/50 hover:text-white'}`} 
                          title="Pan Table Desk"
                        />
                        <MousePointer 
                          className={`w-3.5 h-3.5 transition-all ${paintMode === 'select' ? 'text-white scale-110 drop-shadow-[0_0_4px_rgba(255,255,255,0.8)]' : 'text-pink-200/50 hover:text-white'}`} 
                          title="Multi-Select Drag"
                        />
                        <Paintbrush 
                          className={`w-3.5 h-3.5 transition-all ${paintMode === 'draw' ? 'text-white scale-110 drop-shadow-[0_0_4px_rgba(255,255,255,0.8)]' : 'text-pink-200/50 hover:text-white'}`} 
                          title="Guide Paint Brush"
                        />
                      </div>
                      <ChevronDown className="w-3 h-3 text-white shrink-0" />
                    </button>

                    <AnimatePresence>
                      {activeDropdown === 'paint' && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute left-0 mt-2 w-64 max-w-[calc(100vw-32px)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2.5 select-none text-left z-50 whitespace-normal text-white font-sans"
                        >
                          <div className="px-2 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-2 font-sans">
                            Workspace Mode Desk
                          </div>

                          <div className="flex flex-col gap-1 mb-2 font-sans">
                            <button
                              type="button"
                              onClick={() => {
                                setPaintMode('pan');
                                setSelectedObjectIds([]);
                                setActiveDropdown(null);
                                showAlertNotification?.("✋ Pan Mode active! Click-drag table background to navigate.");
                              }}
                              className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                                paintMode === 'pan' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <Hand className="w-3.5 h-3.5" />
                                <span>Pan Table Desk</span>
                              </span>
                              {paintMode === 'pan' && <span className="text-[10px]">✓</span>}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setPaintMode('select');
                                setActiveDropdown(null);
                                showAlertNotification?.("🖱 Multi-Select mode active! Drag boundaries around cards.");
                              }}
                              className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                                paintMode === 'select' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <MousePointer className="w-3.5 h-3.5" />
                                <span>Multi-Select Drag</span>
                              </span>
                              {paintMode === 'select' && <span className="text-[10px]">✓</span>}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setPaintMode('draw');
                                setSelectedObjectIds([]);
                                showAlertNotification?.("🖌 Paint Brush tool active! Connecting objects triggers rules!");
                              }}
                              className={`w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer ${
                                paintMode === 'draw' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <Paintbrush className="w-3.5 h-3.5" />
                                <span>Guide Paint Brush</span>
                              </span>
                              {paintMode === 'draw' && <span className="text-[10px]">✓</span>}
                            </button>
                          </div>

                          {/* NESTED COLOR & RANGE SLIDER SENSITIVE AREA IF DRAW IS ON */}
                          {paintMode === 'draw' && (
                            <div className="border-t border-slate-800 pt-2.5 mt-1 font-sans">
                              <span className="block text-[8px] uppercase tracking-wider text-slate-400 font-extrabold mb-1.5">
                                Select brush color link:
                              </span>
                              <div className="flex flex-wrap gap-1.5 p-1.5 rounded-lg bg-slate-950/60 border border-slate-850/80 mb-2">
                                {['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#8B5CF6', '#F3F4F6'].map(col => (
                                  <button
                                    key={col}
                                    type="button"
                                    onClick={() => setBrushColor(col)}
                                    style={{ backgroundColor: col }}
                                    className={`w-5.5 h-5.5 rounded-full border transition-all cursor-pointer ${
                                      brushColor === col ? 'border-white scale-110 ring-2 ring-indigo-500/50' : 'border-transparent hover:scale-105'
                                    }`}
                                  />
                                ))}
                              </div>

                              <div className="flex flex-col gap-1 mb-2 bg-slate-950/60 border border-slate-850/80 p-2 rounded-lg font-sans">
                                <div className="flex justify-between items-center text-[9px] text-slate-400">
                                  <span>Stroke Width:</span>
                                  <strong className="text-white font-mono">{brushThickness}px</strong>
                                </div>
                                <input
                                  type="range"
                                  min="2"
                                  max="14"
                                  value={brushThickness}
                                  onChange={(e) => setBrushThickness(parseInt(e.target.value))}
                                  className="w-full accent-indigo-500 h-1 cursor-pointer"
                                />
                              </div>
                            </div>
                          )}

                          {paintStrokes.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaintStrokes([]);
                                showAlertNotification?.("Erased guides!");
                              }}
                              className="w-full mt-1.5 bg-rose-950 hover:bg-rose-900 border border-rose-800 text-rose-300 py-1 rounded text-[10.5px] font-black tracking-wide flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                            >
                              <Trash2 className="w-3 h-3 text-rose-450 animate-pulse" />
                              Erase Drawing Lines ({paintStrokes.length})
                            </button>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>


                  {/* CANVAS SETTINGS & OPERATIONS DROPDOWN */}
                  <div
                    style={{ order: toolbarButtonsOrder.indexOf('board-setup') }}
                    draggable={isRearrangingToolbar}
                    onDragStart={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.dataTransfer.setData("text/plain", 'board-setup');
                      setSelectedToolbarButton('board-setup');
                    }}
                    onDragOver={(e) => {
                      if (isRearrangingToolbar) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId && draggedId !== 'board-setup') {
                        setToolbarButtonsOrder(prev => {
                          const fromIndex = prev.indexOf(draggedId);
                          const toIndex = prev.indexOf('board-setup');
                          if (fromIndex === -1 || toIndex === -1) return prev;
                          const next = [...prev];
                          const [moved] = next.splice(fromIndex, 1);
                          next.splice(toIndex, 0, moved);
                          return next;
                        });
                        showAlertNotification?.(`🥞 Swapped toolbar positions.`);
                      }
                    }}
                    onClick={() => {
                      if (isRearrangingToolbar) {
                        setSelectedToolbarButton('board-setup');
                      }
                    }}
                    className={`relative font-sans rounded-2xl transition-all ${
                      isRearrangingToolbar
                        ? `border border-dashed p-1 cursor-grab active:cursor-grabbing ${
                            selectedToolbarButton === 'board-setup'
                              ? "border-amber-400 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.03]"
                              : "border-slate-700 hover:border-slate-500 bg-slate-900/10"
                          }`
                        : "relative"
                    }`}
                  >
                     {isRearrangingToolbar && (
                       <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-950 px-1 py-0.5 rounded-md border border-slate-750 text-[8px] font-mono select-none z-10 opacity-90 text-white">
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('board-setup', 'left');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Left (ArrowLeft)"
                         >
                           ◀
                         </button>
                         <span className="text-[7px] text-slate-400 font-extrabold px-0.5 uppercase tracking-tighter">Setup</span>
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('board-setup', 'right');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Right (ArrowRight)"
                         >
                           ▶
                         </button>
                       </div>
                     )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isRearrangingToolbar) {
                          setSelectedToolbarButton('board-setup');
                          return;
                        }
                        setActiveDropdown(activeDropdown === 'settings' ? null : 'settings');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer transition-all shadow-xs ${
                        isDay
                          ? "bg-indigo-700 border-indigo-900"
                          : "bg-[#EF103B] border-rose-805 bg-[#EF103B]"
                      } ${
                        (isRearrangingToolbar && selectedToolbarButton === 'board-setup')
                          ? 'ring-2 ring-amber-400 border-amber-400'
                          : activeDropdown === 'settings' ? 'ring-2 ring-indigo-400' : ''
                      }`}
                    >
                      <span>Board Setup</span>
                      <ChevronDown className="w-3 h-3 text-white" />
                    </button>

                    <AnimatePresence>
                      {activeDropdown === 'settings' && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute left-0 mt-2 w-72 max-w-[calc(100vw-32px)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-3 select-none text-left z-50 font-sans text-white"
                        >
                          <div className="px-1.5 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-2.5 font-sans">
                            Infinite Board Operations
                          </div>

                          <div className="space-y-3.5 font-sans">
                            
                            {/* Table zoom controls */}
                            <div>
                              <span className="block text-[8.5px] text-slate-400 font-extrabold uppercase tracking-wider mb-1.5">
                                Desk View zoom:
                              </span>
                              <div className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950 border border-slate-850">
                                <button
                                  type="button"
                                  onClick={() => setCanvasZoom(z => Math.max(0.15, z - 0.1))}
                                  className="p-1 px-2.5 rounded bg-slate-900 border border-slate-700 hover:bg-slate-800 transition-colors text-white text-[11px] font-black cursor-pointer"
                                  title="Zoom Out Table"
                                >
                                  -
                                </button>
                                <span className="text-xs font-mono font-bold text-slate-100">
                                  {Math.round(canvasZoom * 100)}%
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setCanvasZoom(z => Math.min(3.5, z + 0.1))}
                                  className="p-1 px-2.5 rounded bg-slate-900 border border-slate-700 hover:bg-slate-800 transition-colors text-white text-[11px] font-black cursor-pointer"
                                  title="Zoom In Table"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            {/* Font size Scale controls */}
                            <div>
                              <span className="block text-[8.5px] text-slate-400 font-extrabold uppercase tracking-wider mb-1.5 font-sans">
                                Card typography Scale:
                              </span>
                              <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-850 text-center">
                                {[1.0, 1.2, 1.4, 1.6].map((scale) => (
                                  <button
                                    key={`topbar-combined-zoom-${scale}`}
                                    type="button"
                                    onClick={() => setKioskTextScale(scale)}
                                    className={`py-1 rounded text-[10px] font-mono font-black transition-all cursor-pointer ${
                                      kioskTextScale === scale
                                        ? "bg-[#EF103B] text-white font-extrabold"
                                        : "text-slate-400 hover:text-white"
                                    }`}
                                    title={`Enlarge widget fonts to ${Math.round(scale * 100)}%`}
                                  >
                                    {scale === 1.0 ? "Norm" : `${Math.round(scale * 100)}%`}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Checkboxes parameters */}
                            <div className="flex flex-col gap-1.5 pt-1 font-sans">
                              <label className="flex items-center gap-2 cursor-pointer p-1.5 hover:bg-slate-800/40 rounded-lg">
                                <input
                                  type="checkbox"
                                  checked={showTableBackgroundGrid}
                                  onChange={(e) => {
                                    setShowTableBackgroundGrid(e.target.checked);
                                    showAlertNotification?.(e.target.checked ? "Grid enabled!" : "Grid disabled!");
                                  }}
                                  className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                />
                                <span className="text-[11px] font-bold text-slate-200">
                                  Enable dot-grid coordinates
                                </span>
                              </label>

                              {/* Kiosk Header customizer in dropdown */}
                              <div className="border-t border-slate-850 pt-2.5 mt-2 space-y-1">
                                <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">
                                  Custom Presentation Title
                                </span>
                                <input
                                  type="text"
                                  value={kioskHeader}
                                  onChange={(e) => setKioskHeader(e.target.value)}
                                  className="w-full text-[11px] font-semibold px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-850 text-white outline-none focus:border-indigo-500 placeholder-slate-600 font-sans"
                                  placeholder="E.g., Tee Presentation"
                                />
                              </div>

                              {/* Seconds and 24h clock toggle and widgets visibilities */}
                              <div className="border-t border-slate-850 pt-2.5 mt-2 space-y-1">
                                <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">
                                  Kiosk HUD Options
                                </span>
                                <div className="space-y-1 font-sans">
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowSeconds}
                                      onChange={(e) => setKioskShowSeconds(e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Display clock seconds
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskIs24Hour}
                                      onChange={(e) => setKioskIs24Hour(e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Use 24-hour time formatting
                                  </label>
                                  
                                  {/* Widget visibilities for backward compatibility */}
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans pt-1 border-t border-slate-850/40">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowCountdown}
                                      onChange={(e) => toggleKioskObjectVisibilityState?.('countdown', e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Countdown Display Enabled
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowWeather}
                                      onChange={(e) => toggleKioskObjectVisibilityState?.('weather', e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Weather Display Enabled
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowGridBoard}
                                      onChange={(e) => toggleKioskObjectVisibilityState?.('timetable', e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Timetable Display Enabled
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowAnnouncements}
                                      onChange={(e) => toggleKioskObjectVisibilityState?.('bulletins-list', e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Announcements Display Enabled
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10.5px] text-slate-300 font-sans">
                                    <input
                                      type="checkbox"
                                      checked={kioskShowCustomWidgets}
                                      onChange={(e) => toggleKioskObjectVisibilityState?.('custom-widget', e.target.checked)}
                                      className="rounded accent-[#EF103B] w-3.5 h-3.5"
                                    />
                                    Custom Widgets Display Enabled
                                  </label>
                                </div>
                              </div>

                              {/* Custom emblem logo selection */}
                              <div className="border-t border-slate-850 pt-2.5 mt-2 space-y-1">
                                <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider mb-1.5">
                                  Kiosk Emblem Logo File
                                </span>
                                {customLogo ? (
                                  <div className="p-1 px-1.5 rounded-lg bg-slate-950 border border-slate-850 flex items-center justify-between gap-1">
                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                      {customLogo.dataUrl ? (
                                        <img
                                          src={customLogo.dataUrl}
                                          alt="Emblem"
                                          className="w-5.5 h-5.5 rounded bg-white shrink-0 object-cover"
                                        />
                                      ) : (
                                        <div className="w-5.5 h-5.5 rounded bg-slate-800 text-[7px] text-indigo-400 shrink-0 font-black text-center flex items-center justify-center">
                                          {customLogo.fileType === "application/pdf" ? "PDF" : "HEIC"}
                                        </div>
                                      )}
                                      <span className="text-[10px] text-slate-300 font-semibold truncate max-w-[125px]">
                                        {customLogo.fileName}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={handleClearLogo}
                                      className="p-1 text-slate-450 hover:text-white rounded cursor-pointer"
                                      title="Clear Logo"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div>
                                    <input
                                      type="file"
                                      accept=".jpg,.jpeg,.png,.heic,.pdf"
                                      onChange={handleLogoChange}
                                      className="hidden"
                                      id="logo-upload-input-topbar"
                                    />
                                    <label
                                      htmlFor="logo-upload-input-topbar"
                                      className="w-full h-8 border border-dashed border-slate-800 hover:border-slate-500 rounded-lg flex items-center justify-center cursor-pointer transition-all hover:bg-slate-950 p-1 text-white"
                                    >
                                      <span className="text-[10px] text-indigo-400 font-extrabold flex items-center gap-1">
                                        <Plus className="w-3.5 h-3.5" /> Select Logo Image
                                      </span>
                                    </label>
                                  </div>
                                )}
                              </div>

                              {/* ZIP Climate Weather Station and override presets */}
                              <div className="border-t border-slate-850 pt-2.5 mt-2 space-y-2">
                                <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">
                                  ZIP Climate Weather Station
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    maxLength={5}
                                    value={kioskZipCode}
                                    onChange={(e) =>
                                      setKioskZipCode(
                                        e.target.value.replace(/\D/g, "").substring(0, 5)
                                      )
                                    }
                                    className="w-16 border rounded bg-slate-950 border-slate-850 p-1 font-mono text-center text-xs tracking-widest text-white outline-none focus:border-indigo-500"
                                    placeholder="06901"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => fetchWeatherByZipCode(kioskZipCode)}
                                    disabled={kioskWeatherLoading || kioskZipCode.length !== 5}
                                    className="px-2 py-1 bg-indigo-650 hover:bg-indigo-600 disabled:opacity-40 text-white font-extrabold rounded text-[10px]"
                                  >
                                    {kioskWeatherLoading ? "..." : "Fetch"}
                                  </button>
                                </div>
                                {kioskWeatherError && (
                                  <p className="text-[8.5px] text-rose-450 font-bold leading-none">
                                    ⚠ {kioskWeatherError}
                                  </p>
                                )}

                                {/* Climate Icons overrides list */}
                                <div className="space-y-1">
                                  <span className="block text-[7.5px] uppercase text-slate-450 font-semibold">
                                    Override Icon Indicator:
                                  </span>
                                  <div className="grid grid-cols-5 gap-1">
                                    {(['sunny', 'cloudy', 'rainy', 'snowy', 'windy'] as const).map(weatherOption => (
                                      <button
                                        key={`opt-weather-${weatherOption}`}
                                        type="button"
                                        onClick={() => setKioskWeatherIcon(weatherOption)}
                                        className={`py-0.5 rounded text-[8px] font-black text-center uppercase tracking-wider transition-all select-none cursor-pointer ${
                                          kioskWeatherIcon === weatherOption
                                            ? "bg-[#EF103B] text-white"
                                            : "bg-slate-950 text-slate-400 hover:text-white"
                                        }`}
                                      >
                                        {weatherOption.slice(0, 3)}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              <div className="border-t border-slate-850 pt-2.5 mt-2" />

                              <button
                                type="button"
                                onClick={() => {
                                  handleAutoOrganizeGrid();
                                  setActiveDropdown(null);
                                }}
                                className="w-full bg-slate-950 hover:bg-slate-850 hover:text-white border border-slate-800 text-[11px] font-bold text-left px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-2"
                              >
                                <Grid className="w-3.5 h-3.5 text-indigo-450 shrink-0" />
                                <span>Align All to Perfect Columns</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setKioskShowLineRulesEditor(!kioskShowLineRulesEditor);
                                  setActiveDropdown(null);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer ${
                                  kioskShowLineRulesEditor
                                    ? "bg-indigo-950 text-white border border-indigo-500"
                                    : "bg-slate-950 hover:bg-slate-850 text-slate-200 border border-slate-800"
                                }`}
                              >
                                <Code className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                                <span>Compile Line relations console</span>
                              </button>
                            </div>

                            {/* Reset setup layout */}
                            <div className="border-t border-slate-800 pt-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  handleRestoreDefaults();
                                  setActiveDropdown(null);
                                }}
                                className="w-full bg-rose-950 hover:bg-rose-900 border border-rose-900/40 hover:text-white text-rose-300 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider text-center cursor-pointer transition-all focus:outline-none"
                              >
                                Clean Clear Reset Board
                              </button>
                            </div>

                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>


                  {/* LINE BEHAVIORS & INTERACTION RULES DROPDOWN */}
                  <div
                    style={{ order: toolbarButtonsOrder.indexOf('line-rules') }}
                    draggable={isRearrangingToolbar}
                    onDragStart={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.dataTransfer.setData("text/plain", 'line-rules');
                      setSelectedToolbarButton('line-rules');
                    }}
                    onDragOver={(e) => {
                      if (isRearrangingToolbar) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId && draggedId !== 'line-rules') {
                        setToolbarButtonsOrder(prev => {
                          const fromIndex = prev.indexOf(draggedId);
                          const toIndex = prev.indexOf('line-rules');
                          if (fromIndex === -1 || toIndex === -1) return prev;
                          const next = [...prev];
                          const [moved] = next.splice(fromIndex, 1);
                          next.splice(toIndex, 0, moved);
                          return next;
                        });
                        showAlertNotification?.(`🥞 Swapped toolbar positions.`);
                      }
                    }}
                    onClick={() => {
                      if (isRearrangingToolbar) {
                        setSelectedToolbarButton('line-rules');
                      }
                    }}
                    className={`relative font-sans rounded-2xl transition-all ${
                      isRearrangingToolbar
                        ? `border border-dashed p-1 cursor-grab active:cursor-grabbing ${
                            selectedToolbarButton === 'line-rules'
                              ? "border-amber-400 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.03]"
                              : "border-slate-700 hover:border-slate-500 bg-slate-900/10"
                          }`
                        : "relative"
                    }`}
                  >
                     {isRearrangingToolbar && (
                       <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-950 px-1 py-0.5 rounded-md border border-slate-750 text-[8px] font-mono select-none z-10 opacity-90 text-white">
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('line-rules', 'left');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Left (ArrowLeft)"
                         >
                           ◀
                         </button>
                         <span className="text-[7px] text-slate-400 font-extrabold px-0.5 uppercase tracking-tighter">Rules</span>
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('line-rules', 'right');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Right (ArrowRight)"
                         >
                           ▶
                         </button>
                       </div>
                     )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isRearrangingToolbar) {
                          setSelectedToolbarButton('line-rules');
                          return;
                        }
                        setActiveDropdown(activeDropdown === 'linerules' ? null : 'linerules');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer transition-all shadow-xs ${
                        isDay
                          ? "bg-indigo-700 border-indigo-900"
                          : "bg-[#EF103B] border-rose-800"
                      } ${
                        (isRearrangingToolbar && selectedToolbarButton === 'line-rules')
                          ? 'ring-2 ring-amber-400 border-amber-400'
                          : activeDropdown === 'linerules' ? 'ring-2 ring-indigo-400' : ''
                      }`}
                    >
                      <Code className="w-3.5 h-3.5 text-white" />
                      <span>Line Rules</span>
                      <ChevronDown className="w-3.5 h-3.5 text-white" />
                    </button>

                    <AnimatePresence>
                      {activeDropdown === 'linerules' && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-32px)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-4 select-none text-left z-50 text-white font-sans text-xs scrollbar-thin scrollbar-thumb-slate-800"
                        >
                          <div className="px-1 py-0.5 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-2.5 flex items-center justify-between">
                            <span>Line Interaction Rules</span>
                            <span className="text-[7.5px] font-mono text-purple-400 font-extrabold bg-purple-950 px-1 py-0.5 rounded">Console Active</span>
                          </div>

                          <div className="space-y-4">
                            <div className="space-y-2">
                              <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider">
                                Quick Mute / Enable Rule Behaviors:
                              </span>
                              <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                                {lineRules.map((rule) => (
                                  <div key={`dd-rule-${rule.id}`} className="flex items-center justify-between p-1.5 rounded bg-slate-950 border border-slate-850">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <input
                                        type="color"
                                        value={rule.color}
                                        onChange={(e) => {
                                          const updatedColor = e.target.value;
                                          setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, color: updatedColor } : r));
                                        }}
                                        className="w-4.5 h-4.5 rounded border border-white/20 cursor-pointer bg-transparent shrink-0"
                                      />
                                      <span className="text-[10.5px] font-bold text-slate-200 truncate pr-1">
                                        {rule.name}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, isActive: !r.isActive } : r));
                                        }}
                                        className={`px-1.5 py-0.5 rounded text-[8px] font-black transition-all ${
                                          rule.isActive ? "bg-purple-950 text-purple-300 border border-purple-800/60" : "bg-slate-950 text-slate-500 border border-slate-900"
                                        }`}
                                      >
                                        {rule.isActive ? "RUNNING" : "MUTED"}
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="border-t border-slate-800 pt-3">
                              <span className="block text-[8px] text-slate-400 font-extrabold uppercase tracking-wider mb-2">
                                Active Brush Customizer:
                              </span>
                              
                              {(() => {
                                const rule = lineRules.find(r => r.color.toLowerCase() === brushColor.toLowerCase()) || lineRules[0];
                                if (!rule) return <p className="text-[9px] text-slate-500 italic">No matching color rule configured.</p>;
                                return (
                                  <div className="space-y-3 bg-slate-950/70 p-2.5 rounded-lg border border-slate-850">
                                    <div className="flex items-center justify-between gap-1 overflow-hidden">
                                      <div className="flex items-center gap-1 min-w-0">
                                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: rule.color }} />
                                        <span className="text-[10px] font-extrabold text-indigo-400 uppercase truncate">
                                          {rule.name}
                                        </span>
                                      </div>
                                      <span className="text-[8px] font-mono bg-indigo-950 px-1 py-0.5 rounded text-indigo-300 shrink-0">
                                        Active Brush
                                      </span>
                                    </div>

                                    <div>
                                      <label className="block text-[8.5px] text-slate-400 font-bold uppercase tracking-wider mb-1">
                                        Formula Script Action
                                      </label>
                                      <select
                                        value={rule.behavior}
                                        onChange={(e) => {
                                          const val = e.target.value as any;
                                          setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, behavior: val } : r));
                                        }}
                                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-200 font-sans outline-none focus:border-indigo-500"
                                      >
                                        <option value="grid_align">Snap & Align adjacent to source</option>
                                        <option value="magnetic_attract">Magnetic Attraction Stack</option>
                                        <option value="repel_away">Force Repel Pushing (320px)</option>
                                        <option value="equalize_size">Conform Dimensions Width & Height</option>
                                        <option value="apply_theme">Transfer background styling</option>
                                      </select>
                                    </div>

                                    <div>
                                      <div className="flex items-center justify-between mb-1">
                                        <label className="block text-[8.5px] text-slate-400 font-bold uppercase tracking-wider">
                                          Connection Sensitivity
                                        </label>
                                        <span className="text-[9.5px] font-mono text-purple-400 font-black">
                                          {rule.distanceThreshold ?? 280}px
                                        </span>
                                      </div>
                                      <input
                                        type="range"
                                        min="100"
                                        max="500"
                                        step="20"
                                        value={rule.distanceThreshold ?? 280}
                                        onChange={(e) => {
                                          const val = parseInt(e.target.value);
                                          setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, distanceThreshold: val } : r));
                                        }}
                                        className="w-full accent-purple-500 h-1 cursor-pointer"
                                      />
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>

                            <div className="border-t border-slate-800 pt-3 space-y-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setKioskShowLineRulesEditor(!kioskShowLineRulesEditor);
                                  setActiveDropdown(null);
                                }}
                                className={`w-full text-center py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition-all border cursor-pointer ${
                                  kioskShowLineRulesEditor
                                    ? "bg-purple-950 text-white border-purple-500"
                                    : "bg-slate-950 hover:bg-slate-850 text-slate-200 border-slate-800"
                                }`}
                              >
                                {kioskShowLineRulesEditor ? "Hide Relations Drawer" : "Expand Relations Drawer"}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const id = `rule-custom-${Date.now()}`;
                                  const randomColors = ['#F43F5E', '#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#EC4899', '#06B6D4', '#14B8A6'];
                                  const pickedColor = randomColors[Math.floor(Math.random() * randomColors.length)];
                                  setLineRules(prev => [...prev, {
                                    id,
                                    color: pickedColor,
                                    name: 'New Custom Line Link',
                                    behavior: 'grid_align',
                                    isActive: true,
                                    distanceThreshold: 300
                                  }]);
                                  showAlertNotification?.("Created a brand new custom line rule formula!");
                                }}
                                className="w-full bg-[#EF103B] hover:opacity-90 border border-red-500/30 text-white text-[10px] font-extrabold uppercase tracking-wider py-1.5 rounded-lg text-center cursor-pointer transition-all"
                              >
                                Sprout New Line Rule
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>


                  {/* COPY/PASTE CLIPBOARD LOGICAL DROP-DOWN */}
                  <div
                    style={{ order: toolbarButtonsOrder.indexOf('clipboard') }}
                    draggable={isRearrangingToolbar}
                    onDragStart={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.dataTransfer.setData("text/plain", 'clipboard');
                      setSelectedToolbarButton('clipboard');
                    }}
                    onDragOver={(e) => {
                      if (isRearrangingToolbar) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (!isRearrangingToolbar) return;
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData("text/plain");
                      if (draggedId && draggedId !== 'clipboard') {
                        setToolbarButtonsOrder(prev => {
                          const fromIndex = prev.indexOf(draggedId);
                          const toIndex = prev.indexOf('clipboard');
                          if (fromIndex === -1 || toIndex === -1) return prev;
                          const next = [...prev];
                          const [moved] = next.splice(fromIndex, 1);
                          next.splice(toIndex, 0, moved);
                          return next;
                        });
                        showAlertNotification?.(`🥞 Swapped toolbar positions.`);
                      }
                    }}
                    onClick={() => {
                      if (isRearrangingToolbar) {
                        setSelectedToolbarButton('clipboard');
                      }
                    }}
                    className={`relative font-sans rounded-2xl transition-all ${
                      isRearrangingToolbar
                        ? `border border-dashed p-1 cursor-grab active:cursor-grabbing ${
                            selectedToolbarButton === 'clipboard'
                              ? "border-amber-400 bg-amber-500/10 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.03]"
                              : "border-slate-700 hover:border-slate-500 bg-slate-900/10"
                          }`
                        : "relative"
                    }`}
                  >
                     {isRearrangingToolbar && (
                       <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-950 px-1 py-0.5 rounded-md border border-slate-750 text-[8px] font-mono select-none z-10 opacity-90 text-white">
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('clipboard', 'left');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Left (ArrowLeft)"
                         >
                           ◀
                         </button>
                         <span className="text-[7px] text-slate-400 font-extrabold px-0.5 uppercase tracking-tighter">Copy</span>
                         <button
                           type="button"
                           onClick={(e) => {
                             e.stopPropagation();
                             moveToolbarButton('clipboard', 'right');
                           }}
                           className="text-amber-450 hover:text-white px-0.5 cursor-pointer text-[7.5px]"
                           title="Move Right (ArrowRight)"
                         >
                           ▶
                         </button>
                       </div>
                     )}

                    <button
                      type="button"
                      onClick={() => {
                        if (isRearrangingToolbar) {
                          setSelectedToolbarButton('clipboard');
                          return;
                        }
                        setActiveDropdown(activeDropdown === 'clipboard' ? null : 'clipboard');
                      }}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer transition-all shadow-xs ${
                        isDay
                          ? "bg-indigo-700 border-indigo-900 shadow-xs"
                          : "bg-[#EF103B] border-rose-800 shadow-xs"
                      } ${
                        (isRearrangingToolbar && selectedToolbarButton === 'clipboard')
                          ? 'ring-2 ring-amber-400 border-amber-400'
                          : activeDropdown === 'clipboard' ? 'ring-2 ring-indigo-400' : ''
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5 text-white" />
                      <span>Clipboard</span>
                      {clipboardObjects.length > 0 && (
                        <span className={`text-[9px] rounded-full px-1.5 font-bold ${
                          isDay ? "bg-white text-indigo-700" : "bg-white text-[#EF103B]"
                        }`}>
                          {clipboardObjects.length}
                        </span>
                      )}
                      <ChevronDown className="w-3 h-3 text-white" />
                    </button>

                    <AnimatePresence>
                      {activeDropdown === 'clipboard' && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-32px)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2 select-none text-left z-50 text-white font-sans"
                        >
                          <div className="px-2 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-1.5 font-sans">
                            Object Clipboard Stack
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              handleCopySelectedWhiteboardObjects();
                              setActiveDropdown(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold text-slate-100 hover:bg-slate-800 hover:text-white transition-all flex items-center justify-between cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <Copy className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Copy Selected</span>
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono font-sans">Ctrl+C</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (clipboardObjects.length > 0) {
                                handlePasteWhiteboardObjects();
                                setActiveDropdown(null);
                              }
                            }}
                            disabled={clipboardObjects.length === 0}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-between cursor-pointer font-sans ${
                              clipboardObjects.length > 0
                                ? "text-slate-100 hover:bg-slate-800 hover:text-white cursor-pointer"
                                : "text-slate-500 cursor-not-allowed opacity-50 font-sans"
                            }`}
                          >
                            <span className="flex items-center gap-2 font-sans font-sans">
                              <span>Paste ({clipboardObjects.length})</span>
                            </span>
                            <span className="text-[9px] text-slate-400 font-mono font-sans font-sans">Ctrl+V</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                </div>
              </div>

              {/* Status info/indicator for multi-select and canvas indicators */}
              {selectedObjectIds.length > 0 ? (
                <div className="flex items-center gap-2 bg-[#EF103B] px-3 py-1.5 rounded-xl border border-[#EF103B] animate-none shrink-0 self-stretch sm:self-auto justify-between lg:justify-start font-sans">
                  <span className="text-[10px] font-black uppercase text-white tracking-wider font-sans">
                    🎯 Selected {selectedObjectIds.length} cards
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedObjectIds([]);
                      showAlertNotification?.("Clear group selection.");
                    }}
                    className="text-[9px] font-bold text-pink-100 hover:text-white bg-slate-900/15 hover:bg-slate-950/20 px-1.5 py-0.5 rounded transition-all cursor-pointer font-sans"
                  >
                    Clear [Esc]
                  </button>
                </div>
              ) : (
                <div className="hidden lg:flex items-center gap-1 bg-[#EF103B]/15 px-3 py-1 rounded-xl border border-[#EF103B]/20 shrink-0 font-sans">
                  <span className="text-[10px] font-bold text-rose-955 leading-none">
                    Hint: Open browser objects in HD zoom or hold Paint Brush program to trigger rules.
                  </span>
                </div>
              )}
            </div>
          </div>

          <AnimatePresence>
            {kioskShowLineRulesEditor && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden mb-4 relative z-10"
              >
                <div className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800/85 shadow-2xl backdrop-blur-md text-white select-none">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-3 mb-4">
                    <div>
                      <h3 className="text-sm font-black text-indigo-400 tracking-wider flex items-center gap-2 uppercase font-sans">
                        <Code className="w-4 h-4 text-purple-400 animate-pulse" />
                        Whiteboard Line Programmability Console
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Map brush paint selections to automated relational actions. Connect any two board elements to trigger them.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 self-stretch sm:self-auto justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setLineRules([
                            { id: 'rule-indigo', color: '#6366F1', name: 'Grid Snapper Link', behavior: 'grid_align', isActive: true, distanceThreshold: 280 },
                            { id: 'rule-emerald', color: '#10B981', name: 'Style & Color Copier', behavior: 'apply_theme', isActive: true, distanceThreshold: 280 },
                            { id: 'rule-amber', color: '#F59E0B', name: 'Dimension Equalizer', behavior: 'equalize_size', isActive: true, distanceThreshold: 280 },
                            { id: 'rule-rose', color: '#EF4444', name: 'Force Repel Push', behavior: 'repel_away', isActive: true, distanceThreshold: 280 },
                            { id: 'rule-pink', color: '#EC4899', name: 'Magnetic Snap Gatherer', behavior: 'magnetic_attract', isActive: true, distanceThreshold: 280 }
                          ]);
                          showAlertNotification("🔄 Reset line programmable rules to default factory configurations!");
                        }}
                        className="px-2.5 py-1 rounded-md text-[10.5px] font-bold bg-slate-900 border border-slate-800 hover:text-white transition-colors cursor-pointer"
                      >
                        Reset Factory Defaults
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const id = `rule-custom-${Date.now()}`;
                          const randomColors = ['#F43F5E', '#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#EC4899', '#06B6D4', '#14B8A6'];
                          const pickedColor = randomColors[Math.floor(Math.random() * randomColors.length)];
                          setLineRules(prev => [...prev, {
                            id,
                            color: pickedColor,
                            name: 'New Custom Line Link',
                            behavior: 'grid_align',
                            isActive: true,
                            distanceThreshold: 300
                          }]);
                          showAlertNotification("➕ Created a brand new custom line rule formula!");
                        }}
                        className="px-2.5 py-1 rounded-md text-[10.5px] font-black bg-purple-650 hover:bg-purple-600 text-white transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> New Line Rule
                      </button>
                    </div>
                  </div>

                  {/* Rules Scrollable list */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800">
                    {lineRules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`p-4 rounded-xl border transition-all ${
                          rule.isActive
                            ? 'bg-slate-900/60 border-slate-800/80 hover:border-purple-500/40 shadow-xs'
                            : 'bg-slate-950/40 border-slate-900 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {/* Color Block Indicator with Picker */}
                            <div className="relative shrink-0">
                              <input
                                type="color"
                                value={rule.color}
                                onChange={(e) => {
                                  const updatedColor = e.target.value;
                                  setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, color: updatedColor } : r));
                                }}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                              <div
                                style={{ backgroundColor: rule.color }}
                                className="w-5 h-5 rounded-full border border-white/30 shadow-sm active:scale-95 transition-transform"
                                title="Click to customize trigger color code"
                              />
                            </div>
                            
                            <input
                              type="text"
                              value={rule.name}
                              onChange={(e) => {
                                const updatedName = e.target.value;
                                setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, name: updatedName } : r));
                              }}
                              className="bg-transparent text-xs font-bold text-slate-100 focus:outline-none focus:border-b focus:border-purple-500 min-w-[130px] font-sans truncate py-0.5"
                              placeholder="Action Name..."
                            />
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {/* Active/Offline switch buttons */}
                            <button
                              type="button"
                              onClick={() => {
                                setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, isActive: !r.isActive } : r));
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-black transition-all cursor-pointer ${
                                rule.isActive 
                                  ? 'bg-purple-950/80 text-purple-300 border border-purple-800/60' 
                                  : 'bg-slate-950 text-slate-500 border border-slate-900'
                              }`}
                            >
                              {rule.isActive ? 'RUNNING' : 'MUTED'}
                            </button>
                            
                            {/* Deletable button if custom rule */}
                            {rule.id.includes('custom') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLineRules(prev => prev.filter(r => r.id !== rule.id));
                                  showAlertNotification("🗑 Deleted custom behavior trigger!");
                                }}
                                className="p-1 rounded bg-rose-950/40 hover:bg-rose-950 border border-rose-900/30 text-rose-300"
                                title="Delete user rule configuration"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Behavior and Slider Distance Threshold parameters */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-850/50">
                          <div>
                            <label className="block text-[8.5px] text-slate-400 font-extrabold uppercase tracking-wider mb-1">
                              Dynamic Rule Script action
                            </label>
                            <select
                              value={rule.behavior}
                              onChange={(e) => {
                                const val = e.target.value as any;
                                setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, behavior: val } : r));
                              }}
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-200 focus:outline-none focus:border-indigo-500 font-sans"
                            >
                              <option value="grid_align">Snap & Align adjacent to source</option>
                              <option value="magnetic_attract">Magnetic Attraction Stack</option>
                              <option value="repel_away">Force Repel Pushing (320px)</option>
                              <option value="equalize_size">Conform Dimensions Width & Height</option>
                              <option value="apply_theme">Transfer background styling</option>
                            </select>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-[8.5px] text-slate-400 font-extrabold uppercase tracking-wider">
                                Connection Sensitivity
                              </label>
                              <span className="text-[9.5px] font-mono text-purple-400 font-black">
                                {rule.distanceThreshold ?? 280}px
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min="100"
                                max="500"
                                step="20"
                                value={rule.distanceThreshold ?? 280}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setLineRules(prev => prev.map(r => r.id === rule.id ? { ...r, distanceThreshold: val } : r));
                                }}
                                className="w-full accent-purple-500 h-1 cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 p-3 rounded-lg bg-indigo-950/20 border border-indigo-900/40 text-[10.5px] text-slate-300 leading-relaxed flex items-start gap-2 font-sans select-text">
                    <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-indigo-300 font-black uppercase tracking-wider block mb-0.5">🎮 Interactive Whiteboard Programming Guidelines:</span>
                      To trigger a custom interactive behavior, set your tool to <span className="text-white font-bold">Paint Brush</span>, select a brush color matching a running program above, and draw a line connecting <span className="text-white font-bold">any two whiteboards objects</span> (starting near one object and ending close to another). Try drawing with the <span className="text-rose-450 font-bold">Rose brush to repel objects</span> or the <span className="text-emerald-450 font-bold">Emerald brush to sync styles</span> instantly!
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Greenlight Whiteboard Multi-Layout Organizer Panel */}
          <AnimatePresence>
            {selectedObjectIds.length >= 2 && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="p-3 mb-4 rounded-xl border bg-slate-900 text-white flex flex-col md:flex-row items-center justify-between gap-3 shadow-md border-indigo-500/30 select-none z-10 relative"
              >
                <div className="flex items-center gap-2">
                  <div className="w-5.5 h-5.5 bg-indigo-500 text-white rounded flex items-center justify-center text-[10px] font-black uppercase shrink-0">
                    GO
                  </div>
                  <div className="text-left">
                    <h5 className="font-extrabold text-[12px] uppercase text-indigo-300 leading-none">
                      Presentation Board Organizer
                    </h5>
                    <p className="text-[10px] text-slate-400 mt-1 font-sans leading-none">
                      Automatically rearrange the <span className="font-bold text-white font-sans">{selectedObjectIds.length} selected cards</span> into neat board structures!
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={handleAlignSelectedLeft}
                    className="bg-slate-800 hover:bg-slate-700 hover:text-indigo-300 border border-slate-700 hover:border-indigo-400 text-[10.5px] font-bold px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1 text-slate-100"
                  >
                    <span>⬅ Align Left</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAlignSelectedTop}
                    className="bg-slate-800 hover:bg-slate-700 hover:text-indigo-300 border border-slate-700 hover:border-indigo-400 text-[10.5px] font-bold px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1 text-slate-100"
                  >
                    <span>⬆ Align Top</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleArrangeSelectedGrid}
                    className="bg-indigo-650 hover:bg-indigo-600 border border-indigo-450 text-[10.5px] font-black px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1 shadow-sm text-slate-100"
                  >
                    <span>📊 Arrange in Grid</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCascadeSelected}
                    className="bg-slate-800 hover:bg-slate-700 hover:text-indigo-300 border border-slate-700 hover:border-indigo-400 text-[10.5px] font-bold px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1 text-slate-100"
                  >
                    <span>🥞 Pile Stack</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleNormalizeSelectedSizes}
                    className="bg-slate-800 hover:bg-slate-700 hover:text-indigo-300 border border-slate-700 hover:border-indigo-400 text-[10.5px] font-bold px-3 py-1.5 rounded transition-all cursor-pointer flex items-center gap-1 text-slate-100"
                    title="Scale all selected items to match size dimensions of target active object"
                  >
                    <span>📐 Normalize Sizes</span>
                  </button>

                  <div className="w-px h-5 border-l border-slate-800 mx-1 block" />

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedObjectIds([]);
                      showAlertNotification?.("Clear group selection.");
                    }}
                    className="bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800 text-[10px] font-bold px-2.5 py-1.5 rounded transition-all cursor-pointer font-sans"
                  >
                    Cancel [Esc]
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Core Infinite-Zoomable Table Board Frame */}
          <div
            id="kiosk-infinite-table"
            onPointerDown={handleTablePointerDown}
            onPointerMove={handleTablePointerMove}
            onPointerUp={handleTablePointerUp}
            onPointerCancel={handleTablePointerUp}
            onWheel={handleTableWheel}
            className={`w-full h-[760px] rounded-2xl overflow-hidden relative border select-none transition-all duration-350 shadow-inner group ${
              isDay 
                ? "bg-slate-100 border-slate-350 ring-1 ring-slate-200" 
                : "bg-slate-900/90 border-slate-850 ring-1 ring-slate-800"
            } ${paintMode === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : paintMode === 'select' ? 'cursor-cell' : 'cursor-crosshair'}`}
          >
            {/* Ambient Wood/Industrial Table Grid Background */}
            {showTableBackgroundGrid && (
              <div
                className={`absolute inset-0 pointer-events-none transition-opacity opacity-25 ${
                  isDay
                    ? "bg-[radial-gradient(#6366f1_1px,transparent_1px)] bg-[size:32px_32px]"
                    : "bg-[radial-gradient(#ffffff_1px,transparent_1px)] bg-[size:32px_32px]"
                }`}
              />
            )}

            {/* Subtle table boundary coordinate crosshair center indicator */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 pointer-events-none flex items-center justify-center opacity-40">
              <div className="w-4 h-[1px] bg-slate-500 absolute" />
              <div className="w-[1px] h-4 bg-slate-500 absolute" />
            </div>

            {/* Infinite-Canvas Panable & Zoomable container root */}
            <div
              style={{
                transform: `translate(${canvasPanX}px, ${canvasPanY}px) scale(${canvasZoom})`,
                transformOrigin: "0 0",
              }}
              className="absolute inset-0 pointer-events-none"
            >
              <div className="relative w-full h-full pointer-events-auto">
                {/* SVG overlay containing free-hand user lines, alignment indicators, straightened grids */}
                <svg className="absolute inset-0 w-[4000px] h-[3000px] pointer-events-none overflow-visible">
                  {/* Grid Crossticks for background drafting table */}
                  <defs>
                    <pattern id="table-blueprint-grid" width="100" height="100" patternUnits="userSpaceOnUse">
                      <path d="M 100 0 L 0 0 0 100" fill="none" stroke={isDay ? "rgba(99,102,241,0.06)" : "rgba(255,255,255,0.03)"} strokeWidth="1" />
                      <circle cx="50" cy="50" r="1.5" fill={isDay ? "rgba(99,102,241,0.12)" : "rgba(255,255,255,0.06)"} />
                    </pattern>
                  </defs>
                  
                  {/* Blueprint backcloth */}
                  <rect width="4500" height="3500" fill="url(#table-blueprint-grid)" opacity="0.85" />

                  {/* Draw and Render Permanent Custom Lines & straight snaps on the Board */}
                  {paintStrokes.map((stroke) => {
                    const pointsStr = stroke.points.map(p => `${p.x},${p.y}`).join(' ');
                    const midX = stroke.points[0] ? (stroke.points[0].x + stroke.points[stroke.points.length-1].x) / 2 : 0;
                    const midY = stroke.points[0] ? (stroke.points[0].y + stroke.points[stroke.points.length-1].y) / 2 : 0;

                    return (
                      <g key={stroke.id} className="transition-opacity hover:opacity-100">
                        {stroke.isStraight ? (
                          <>
                            {/* Dotted Straight Alignment Plane Line */}
                            <polyline
                              points={pointsStr}
                              fill="none"
                              stroke={stroke.color}
                              strokeWidth={stroke.thickness}
                              strokeDasharray="4 4"
                              className="animate-pulse"
                            />
                            {/* Visual Alignment helper halos */}
                            <polyline
                              points={pointsStr}
                              fill="none"
                              stroke={stroke.color}
                              strokeWidth={stroke.thickness + 6}
                              strokeOpacity="0.12"
                            />
                            
                            {/* Alignment Label Badge Tag hanging over the line */}
                            {stroke.label && (
                              <foreignObject
                                x={midX - 110}
                                y={midY - 14}
                                width="220"
                                height="28"
                                className="overflow-visible"
                              >
                                <div className="px-2 py-0.5 rounded-full bg-slate-900 border border-indigo-500/40 text-[9px] font-bold text-indigo-300 text-center shadow-lg uppercase backdrop-blur-xs select-none">
                                  {stroke.label}
                                </div>
                              </foreignObject>
                            )}
                          </>
                        ) : (
                          /* Curved organic pencil line brush */
                          <polyline
                            points={pointsStr}
                            fill="none"
                            stroke={stroke.color}
                            strokeWidth={stroke.thickness}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            opacity="0.82"
                          />
                        )}
                      </g>
                    );
                  })}

                  {/* Active drawing stroke tracking under the pencil tip */}
                  {isPainting && currentStroke.length > 1 && (
                    <polyline
                      points={currentStroke.map(p => `${p.x},${p.y}`).join(' ')}
                      fill="none"
                      stroke={brushColor}
                      strokeWidth={brushThickness}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="opacity-70"
                    />
                  )}

                  {/* Dynamic brand-pink selection bounding box */}
                  {dragSelectStart && dragSelectEnd && (
                    <rect
                      x={Math.min(dragSelectStart.x, dragSelectEnd.x)}
                      y={Math.min(dragSelectStart.y, dragSelectEnd.y)}
                      width={Math.abs(dragSelectEnd.x - dragSelectStart.x)}
                      height={Math.abs(dragSelectEnd.y - dragSelectStart.y)}
                      fill="rgba(255, 141, 161, 0.15)"
                      stroke="#EF103B"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                      rx="4"
                    />
                  )}
                </svg>

                {/* --- RENDER INDIVIDUAL Whiteboard Objects (countdown, weather, timetable, bulletins-list, custom-widget, individual-card) --- */}
                {kioskObjects.map((obj) => {
                  const isUnlocked = unlockedObjectIds.includes(obj.id);
                  
                  // Setup dynamic font styling and customizable colors (defaulting to #FF8DA1)
                  const objColor = obj.color || "#FF8DA1";
                  const objFontFamily = obj.fontFamily || "monospace";
                  
                  // Support backwards compatibility for obj.fontSize as font scale percentage when > 30
                  const objScale = (obj.fontSize && obj.fontSize > 30) ? obj.fontSize : 100;
                  const objFontSize = (obj.fontSize && obj.fontSize <= 30) ? obj.fontSize : 13;
                  const objFontWeight = obj.fontWeight || "normal";
                  const objFontStyle = obj.fontStyle || "normal";
                  const isToolbarMinimized = obj.toolbarMinimized === true;

                  const getCardDefaultSize = (type: string): { width: number; height: number } => {
                    switch (type) {
                      case "timetable":
                        return { width: 900, height: 400 };
                      case "message-wall":
                        return { width: 460, height: 450 };
                      case "individual-card":
                        return { width: 450, height: 260 };
                      case "bulletins-list":
                        return { width: 450, height: 415 };
                      case "custom-widget":
                        return { width: 450, height: 415 };
                      case "webpage":
                        return { width: 560, height: 480 };
                      case "gimp-whiteboard":
                        return { width: 740, height: 580 };
                      case "countdown":
                        return { width: 450, height: 320 };
                      case "weather":
                        return { width: 450, height: 320 };
                      case "clock":
                        return { width: 450, height: 240 };
                      case "current-activity":
                        return { width: 450, height: 280 };
                      case "presentation-title":
                        return { width: 500, height: 200 };
                      case "media":
                        return { width: 450, height: 320 };
                      default:
                        return { width: 450, height: 320 };
                    }
                  };

                  const def = getCardDefaultSize(obj.type);

                  const headerHeight = obj.isCollapsed ? 38 : 37;
                  const toolbarHeight = obj.isCollapsed ? 0 : (isToolbarMinimized ? 22 : 64);
                  const contentAreaHeight = obj.height - headerHeight - toolbarHeight;

                  const defaultToolbarHeight = isToolbarMinimized ? 22 : 64;
                  const defContentAreaHeight = Math.max(10, def.height - 37 - (obj.isCollapsed ? 0 : defaultToolbarHeight));

                  const resizeRatioX = obj.width / def.width;
                  const resizeRatioY = Math.max(10, contentAreaHeight) / defContentAreaHeight;

                  // Minimum limit keeps aspect ratio perfectly inside the card, avoiding any cutting off/clipping!
                  let rawScale = Math.min(resizeRatioX, resizeRatioY);
                  if (obj.type === "individual-card") {
                    // Sticky note has no character cap to allow users to write arbitrarily long notes,
                    // and instead of letting text shrink to microscopic unreadable sizes, we allow scrolling!
                    // We calculate rawScale primarily from change in width, ensuring readable scale sizing (minimum of 0.7)
                    rawScale = Math.max(0.7, resizeRatioX);
                  }
                  const finalScale = (objScale / 100) * rawScale;

                  // Render internal corresponding card components
                  let objectContentBody = null;

                  if (obj.type === "countdown") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text font-mono" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center gap-3 justify-center mb-4 select-none">
                          <Clock className="w-5 h-5 rotate-clockwise" style={{ color: objColor }} />
                          <h4 className="text-[14px] font-black tracking-widest text-indigo-600" style={{ color: objColor }}>
                            {obj.title || "BOARD COUNTDOWN"}
                          </h4>
                        </div>
                        
                        {/* Compact Clock timer display */}
                        <div className="flex flex-col items-center justify-center bg-slate-50 rounded-none py-3 px-4 border shadow-inner grow select-none" style={{ borderColor: objColor }}>
                          <span className="text-3xl font-black font-mono tracking-widest leading-none" style={{ color: objColor }}>
                            {formatTimeSeconds(activeRemainingSecs)}
                          </span>
                          <span className="text-[10px] font-bold tracking-wider uppercase mt-2 opacity-80" style={{ color: objColor }}>
                            TIME TO NEXT TARGET
                          </span>
                        </div>

                        {/* Informational Live Badge */}
                        <div className="mt-4 flex items-center justify-center gap-1.5 p-1.5 rounded-none border select-none" style={{ borderColor: objColor, backgroundColor: "transparent" }}>
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style={{ backgroundColor: objColor }}></span>
                            <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: objColor }}></span>
                          </span>
                          <span className="text-[9.5px] font-black uppercase tracking-widest" style={{ color: objColor }}>
                            Live clock synchronized
                          </span>
                        </div>
                      </div>
                    );
                  } else if (obj.type === "weather") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text justify-between" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center justify-between border-b pb-2.5 shrink-0" style={{ borderBottomColor: objColor }}>
                          <div className="flex items-center gap-2">
                            <Cloud className="w-5 h-5" style={{ color: objColor }} />
                            <div>
                              <h4 className="text-xs font-black tracking-wider uppercase" style={{ color: objColor }}>
                                {obj.title || "CAMPUS WEATHER"}
                              </h4>
                              <p className="text-[10px] font-bold opacity-85" style={{ color: objColor }}>Station ZIP: {kioskZipCode}</p>
                            </div>
                          </div>
                          <span className="text-xl font-mono font-black" style={{ color: objColor }}>{kioskWeatherTemp}°F</span>
                        </div>

                        {/* Status, wind, and rain elements taking up the entire space beneath the weather and zip code */}
                        <div className="flex items-stretch justify-between gap-3 grow py-3 select-none">
                          {/* Element 1: Status */}
                          <button
                            type="button"
                            onClick={() => showAlertNotification?.(`Status Element: Currently ${kioskWeatherIcon}`)}
                            className="w-[30%] flex flex-col items-center justify-center bg-slate-50 hover:bg-slate-100 hover:border-slate-300 rounded-none border transition-all cursor-pointer p-2.5 space-y-1.5 active:scale-95 shrink-0"
                            style={{ borderColor: objColor }}
                            title="Status Element Details"
                          >
                            <Sun className="w-8 h-8 animate-spin shrink-0" style={{ color: objColor, animationDuration: '20s' }} />
                            <div className="flex flex-col items-center text-center">
                              <span className="text-[8.5px] font-bold uppercase tracking-wider opacity-75" style={{ color: objColor }}>Status</span>
                              <span className="text-[10px] font-black capitalize mt-0.5 line-clamp-1" style={{ color: objColor }}>{kioskWeatherIcon}</span>
                            </div>
                          </button>

                          {/* Element 2: Wind */}
                          <button
                            type="button"
                            onClick={() => showAlertNotification?.(`Wind Element: Blowing at 14 mph`)}
                            className="w-[30%] flex flex-col items-center justify-center bg-slate-50 hover:bg-slate-100 hover:border-slate-300 rounded-none border transition-all cursor-pointer p-2.5 space-y-1.5 active:scale-95 shrink-0"
                            style={{ borderColor: objColor }}
                            title="Wind Element Details"
                          >
                            <Wind className="w-8 h-8 shrink-0" style={{ color: objColor }} />
                            <div className="flex flex-col items-center text-center">
                              <span className="text-[8.5px] font-bold uppercase tracking-wider opacity-75" style={{ color: objColor }}>Wind</span>
                              <span className="text-[10px] font-black mt-0.5 line-clamp-1" style={{ color: objColor }}>14 mph</span>
                            </div>
                          </button>

                          {/* Element 3: Rain */}
                          <button
                            type="button"
                            onClick={() => showAlertNotification?.(`Rain Element: Precipitation chance is 8%`)}
                            className="w-[30%] flex flex-col items-center justify-center bg-slate-50 hover:bg-slate-100 hover:border-slate-300 rounded-none border transition-all cursor-pointer p-2.5 space-y-1.5 active:scale-95 shrink-0"
                            style={{ borderColor: objColor }}
                            title="Rain Element Details"
                          >
                            <CloudRain className="w-8 h-8 shrink-0" style={{ color: objColor }} />
                            <div className="flex flex-col items-center text-center">
                              <span className="text-[8.5px] font-bold uppercase tracking-wider opacity-75" style={{ color: objColor }}>Rain</span>
                              <span className="text-[10px] font-black mt-0.5 line-clamp-1" style={{ color: objColor }}>8%</span>
                            </div>
                          </button>
                        </div>
                      </div>
                    );
                  } else if (obj.type === "timetable") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text" style={{ color: objColor, fontFamily: objFontFamily }}>
                        {/* Header block */}
                        <div className="flex items-center gap-2 mb-3 border-b pb-2.5" style={{ borderBottomColor: objColor }}>
                          <Grid className="w-4.5 h-4.5" style={{ color: objColor }} />
                          <h4 className="text-xs font-black tracking-widest uppercase" style={{ color: objColor }}>
                            {obj.title || "COLLEGE TIME TABLE"}
                          </h4>
                        </div>

                        {/* Responsive Schedule Grid Table layout based on live state schema list */}
                        <div className="grow overflow-y-auto max-h-[290px] space-y-1.5 pr-1 text-[11px] scrollbar-thin" style={{ scrollbarColor: `${objColor} transparent` }}>
                          {items.length === 0 ? (
                            <div className="text-center py-6 font-medium opacity-60" style={{ color: objColor }}>
                              No academic subjects defined.
                            </div>
                          ) : (
                            items.map((item, idx) => {
                              const bounds = scheduleBounds[idx];
                              const isActive = idx === activeIdx;
                              const isPassed = idx < activeIdx;
                              const rangeStr = bounds
                                ? `${formatSecondsToHHMM(bounds.start, kioskIs24Hour)} - ${formatSecondsToHHMM(bounds.end, kioskIs24Hour)}`
                                : "--:--";

                              return (
                                <div
                                  key={item.id || idx}
                                  className="flex items-center justify-between p-2 rounded-none border transition-all"
                                  style={{
                                    borderColor: objColor,
                                    backgroundColor: isActive ? `${objColor}15` : "transparent",
                                  }}
                                >
                                  <div className="flex items-center gap-3">
                                    <span 
                                      style={{ color: objColor, borderColor: objColor, backgroundColor: `${objColor}08` }}
                                      className="font-mono font-black w-24 uppercase shrink-0 px-1.5 py-0.5 rounded-none border text-center text-[10px]"
                                    >
                                      {rangeStr}
                                    </span>
                                    <div className="min-w-0">
                                      <span 
                                        style={{ color: objColor }}
                                        className="font-bold block leading-tight truncate"
                                      >
                                        {item.type === "period" ? item.name : item.name || "Passing Interval"}
                                      </span>
                                    </div>
                                  </div>
                                  <span 
                                    className="px-2 py-0.5 rounded-none text-[10px] uppercase font-bold border"
                                    style={{
                                      borderColor: objColor,
                                      color: objColor,
                                      backgroundColor: isActive ? `${objColor}20` : "transparent",
                                      opacity: isPassed ? 0.5 : 1
                                    }}
                                  >
                                    {isActive ? "ACTIVE" : isPassed ? "PASSED" : "PENDING"}
                                  </span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  } else if (obj.type === "bulletins-list") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text text-left" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center justify-between border-b pb-2 mb-3" style={{ borderBottomColor: objColor }}>
                          <h4 className="text-xs font-black tracking-widest uppercase" style={{ color: objColor }}>
                            {obj.title || "HEADLINES BULLETIN"}
                          </h4>
                          <div className="flex items-center gap-1.5 shrink-0 select-none">
                            <button
                              type="button"
                              onClick={() => setBulletinsInnerEdit(!bulletinsInnerEdit)}
                              style={{ borderColor: objColor, color: objColor }}
                              className="text-[9px] border px-2 py-0.5 font-bold hover:bg-slate-50 transition-colors uppercase cursor-pointer"
                            >
                              {bulletinsInnerEdit ? "View List" : "➕ Add Bulletin"}
                            </button>
                            <span 
                              style={{ borderColor: `${objColor}50`, color: objColor, backgroundColor: `${objColor}08` }}
                              className="text-[9.5px] border px-1.5 py-0.5 font-mono"
                            >
                              Qty: {kioskAnnouncements.length}
                            </span>
                          </div>
                        </div>

                        {bulletinsInnerEdit ? (
                          <div className="grow flex flex-col gap-2 overflow-y-auto pr-1 text-[11px] animate-fade-in text-left">
                            <span className="text-[9.5px] font-black uppercase tracking-wider block opacity-70">
                              Create Live Bulletin Posting
                            </span>
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={newAnnTitle}
                                onChange={(e) => setNewAnnTitle(e.target.value)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="w-full bg-white border rounded-none px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-offset-1 focus:ring-slate-300"
                                placeholder="Headline (e.g., Campus Event)"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <textarea
                                rows={2}
                                value={newAnnContent}
                                onChange={(e) => setNewAnnContent(e.target.value)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="w-full bg-white border rounded-none px-2 py-1 text-xs outline-none resize-none focus:ring-1 focus:ring-offset-1"
                                placeholder="Details of direct message..."
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-auto pt-2 border-t border-dashed" style={{ borderColor: `${objColor}30` }}>
                              <select
                                value={newAnnType}
                                onChange={(e: any) => setNewAnnType(e.target.value)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="bg-white border text-[10px] rounded-none px-1.5 py-1 outline-none cursor-pointer font-bold"
                              >
                                <option value="info">Info</option>
                                <option value="success">Success</option>
                                <option value="warning">Warning</option>
                                <option value="alert">Alert</option>
                              </select>

                              <button
                                onClick={() => {
                                  handleAddAnnouncement();
                                  setBulletinsInnerEdit(false);
                                  showAlertNotification("Published new Announcement Bulletin!");
                                }}
                                disabled={!newAnnTitle.trim() || !newAnnContent.trim()}
                                style={{ backgroundColor: objColor }}
                                className="px-3 py-1 text-white text-[10.5px] rounded-none font-bold hover:opacity-90 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5 text-white" />
                                Publish
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grow overflow-y-auto max-h-[300px] space-y-2 pr-1 text-[10.5px] scrollbar-thin text-left animate-fade-in" style={{ scrollbarColor: `${objColor} transparent` }}>
                            {kioskAnnouncements.length === 0 ? (
                              <div className="text-center py-6 font-medium opacity-60" style={{ color: objColor }}>
                                No announcements published. Click "Add Bulletin" to create one.
                              </div>
                            ) : (
                              kioskAnnouncements.map((ann) => (
                                <div
                                  key={ann.id}
                                  style={{ borderColor: objColor }}
                                  className="p-2.5 rounded-none bg-slate-50/55 border hover:bg-slate-100 transition-colors flex flex-col relative"
                                >
                                  <div className="flex items-center justify-between mb-1.5 font-mono">
                                    <span 
                                      className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-none border"
                                      style={{
                                        borderColor: objColor,
                                        color: objColor,
                                        backgroundColor: ann.type === 'warning' ? `${objColor}15` : 'transparent'
                                      }}
                                    >
                                      {ann.type}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[9px] font-mono opacity-60" style={{ color: objColor }}>
                                        {ann.timestamp}
                                      </span>
                                      <button
                                        onClick={() => {
                                          handleRemoveAnnouncement(ann.id);
                                          showAlertNotification("Removed Announcement item.");
                                        }}
                                        className="text-red-500 hover:text-red-700 cursor-pointer p-0.5 hover:bg-red-50 rounded transition-colors"
                                        title="Delete announcement"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                  <h5 className="font-bold mb-1 mr-5" style={{ color: objColor }}>{ann.title}</h5>
                                  <p className="leading-relaxed text-[10px] opacity-80" style={{ color: objColor }}>{ann.content}</p>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  } else if (obj.type === "custom-widget") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text text-left" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center justify-between border-b pb-2 mb-3" style={{ borderBottomColor: objColor }}>
                          <h4 className="text-xs font-black tracking-widest uppercase" style={{ color: objColor }}>
                            {obj.title || "INTEGRATED ANNOUNCEMENTS"}
                          </h4>
                          <div className="flex items-center gap-1.5 shrink-0 select-none">
                            <button
                              type="button"
                              onClick={() => {
                                if (bentoInnerEdit) {
                                  handleCancelCustomWidgetEdit();
                                }
                                setBentoInnerEdit(!bentoInnerEdit);
                              }}
                              style={{ borderColor: objColor, color: objColor }}
                              className="text-[9px] border px-2 py-0.5 font-bold hover:bg-slate-50 transition-colors uppercase cursor-pointer"
                            >
                              {bentoInnerEdit ? "View Cards" : "➕ Create Bento"}
                            </button>
                            <span 
                              style={{ borderColor: `${objColor}50`, color: objColor, backgroundColor: `${objColor}08` }}
                              className="text-[9.5px] border px-1.5 py-0.5 font-mono"
                            >
                              Qty: {kioskCustomWidgets.length}
                            </span>
                          </div>
                        </div>

                        {bentoInnerEdit ? (
                          <div className="grow flex flex-col gap-2 overflow-y-auto pr-1 text-[11px] animate-fade-in text-left">
                            <span className="text-[9.5px] font-black uppercase tracking-wider block opacity-70">
                              {editingWidgetId ? "✏ Edit Bento Card" : "✨ Create New Bento Card"}
                            </span>
                            
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={newWidgetTitle}
                                onChange={(e) => setNewWidgetTitle(e.target.value)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="w-full bg-white border rounded-none px-2 py-1 text-[11px] outline-none"
                                placeholder="Card Title (e.g., Physics Lab)"
                              />
                            </div>

                            <div className="space-y-1">
                              <textarea
                                rows={2}
                                value={newWidgetContent}
                                onChange={(e) => setNewWidgetContent(e.target.value)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="w-full bg-white border rounded-none px-2 py-1 text-[11px] outline-none resize-none"
                                placeholder="Bento description or updates..."
                              />
                            </div>

                            {/* Presets Row: Color & Icons */}
                            <div className="grid grid-cols-2 gap-2 pb-1.5 border-b border-dashed" style={{ borderColor: `${objColor}25` }}>
                              <div>
                                <label className="text-[8px] font-bold uppercase opacity-80 block mb-1">Color Block</label>
                                <div className="flex gap-1">
                                  {[
                                    "#EF103B",
                                    "#FF8DA1",
                                    "#312E81",
                                    "#1E293B",
                                    "#10B981",
                                  ].map((color) => (
                                    <button
                                      key={`bento-inner-col-${color}`}
                                      type="button"
                                      onClick={() => setNewWidgetBgColor(color)}
                                      style={{ backgroundColor: color }}
                                      className={`w-3.5 h-3.5 rounded-full border ${
                                        newWidgetBgColor === color
                                          ? "border-black scale-110 shadow-xs"
                                          : "border-slate-300"
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>

                              <div>
                                <label className="text-[8px] font-bold uppercase opacity-80 block mb-0.5">Preset Icon</label>
                                <select
                                  value={newWidgetIconIdx}
                                  onChange={(e) => setNewWidgetIconIdx(parseInt(e.target.value))}
                                  style={{ borderColor: objColor, color: objColor }}
                                  className="bg-white border text-[9px] rounded-none px-1 py-0.5 w-full outline-none cursor-pointer"
                                >
                                  <option value="0">Crest</option>
                                  <option value="1">Atom</option>
                                  <option value="2">Book</option>
                                  <option value="3">Term</option>
                                  <option value="4">Trophy</option>
                                </select>
                              </div>
                            </div>

                            {/* Column span selector */}
                            <div className="flex items-center justify-between gap-1.5 pb-1 select-none">
                              <span className="text-[9px] font-bold uppercase opacity-80">
                                Column Width:
                              </span>
                              <select
                                value={newWidgetColSpan}
                                onChange={(e) => setNewWidgetColSpan(parseInt(e.target.value) as 1 | 2)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="bg-white border text-[10px] rounded-none px-1.5 py-0.5"
                              >
                                <option value="1">Half Width (1 Col)</option>
                                <option value="2">Full Width (2 Cols)</option>
                              </select>
                            </div>

                            {/* Action Buttons inside Bento Editor */}
                            <div className="flex gap-1.5 mt-auto pt-2 border-t" style={{ borderColor: `${objColor}25` }}>
                              <button
                                onClick={() => {
                                  handleAddCustomWidget();
                                  setBentoInnerEdit(false);
                                  showAlertNotification(editingWidgetId ? "Updated Bento card!" : "Created Bento card!");
                                }}
                                disabled={!newWidgetTitle.trim() || !newWidgetContent.trim()}
                                style={{ backgroundColor: objColor }}
                                className="flex-1 py-1 text-white text-[10.5px] font-black rounded-none flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                              >
                                {editingWidgetId ? <CheckCircle2 className="w-3.5 h-3.5 text-white" /> : <Plus className="w-3.5 h-3.5 text-white" />}
                                {editingWidgetId ? "Save" : "Create"}
                              </button>
                              <button
                                onClick={() => {
                                  handleCancelCustomWidgetEdit();
                                  setBentoInnerEdit(false);
                                }}
                                className="px-2 py-1 bg-slate-100 border text-slate-705 text-slate-700 text-[10.5px] hover:bg-slate-200"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="grow overflow-y-auto max-h-[300px] space-y-2.5 pr-1 scrollbar-thin text-left animate-fade-in" style={{ scrollbarColor: `${objColor} transparent` }}>
                            {kioskCustomWidgets.length === 0 ? (
                              <div className="text-center py-6 font-medium opacity-60" style={{ color: objColor }}>
                                No Bento Cards. Click "Create Bento" to configure a widget.
                              </div>
                            ) : (
                              kioskCustomWidgets.map((cw) => (
                                <div
                                  key={cw.id}
                                  style={{ borderColor: objColor, borderLeftColor: cw.bgColor || objColor }}
                                  className="p-3 bg-slate-50 border-l-[3.5px] border-y border-r hover:bg-slate-100 transition-all rounded-none flex items-start justify-between gap-1.5 relative group/bentoitem"
                                >
                                  <div className="flex-1 min-w-0 pr-12">
                                    <h5 className="text-[11px] font-bold mb-1 flex items-center gap-1.5 flex-wrap" style={{ color: objColor }}>
                                      {cw.title}
                                      {cw.colSpan === 2 && (
                                        <span 
                                          style={{ color: objColor, borderColor: `${objColor}60`, backgroundColor: `${objColor}08` }}
                                          className="px-1 py-[0.5px] text-[7.5px] rounded uppercase font-black tracking-widest border font-mono"
                                        >
                                          Full Size
                                        </span>
                                      )}
                                    </h5>
                                    <p className="text-[10px] leading-relaxed opacity-85" style={{ color: objColor }}>{cw.content}</p>
                                  </div>

                                  <div className="absolute right-1 top-2 flex items-center gap-1 shrink-0 opacity-80 group-hover/bentoitem:opacity-100 transition-opacity">
                                    <button
                                      onClick={() => {
                                        handleEditCustomWidgetStart(cw);
                                        setBentoInnerEdit(true);
                                      }}
                                      className="p-1 rounded hover:bg-slate-100 cursor-pointer transition-colors"
                                      title="Edit Bento card details"
                                    >
                                      <Pencil className="w-3 h-3" stroke={objColor} />
                                    </button>
                                    <button
                                      onClick={() => {
                                        handleRemoveCustomWidget(cw.id);
                                        showAlertNotification("Removed Bento Card item.");
                                      }}
                                      className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors"
                                      title="Delete Bento card"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    );
                  } else if (obj.type === "individual-card") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-text cursor-text" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center gap-2.5 mb-2 border-b pb-1.5 animate-fade-in" style={{ borderBottomColor: objColor }}>
                          <div
                            style={{ backgroundColor: objColor, color: "#FFFFFF" }}
                            className="w-7 h-7 rounded-none flex items-center justify-center text-[11px] shrink-0 font-extrabold shadow-sm"
                          >
                            📝
                          </div>
                          <input
                            type="text"
                            value={obj.title || ""}
                            onChange={(e) => {
                              const nextTitle = e.target.value;
                              setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, title: nextTitle } : o));
                            }}
                            onFocus={() => setActiveSelectedObjId(obj.id)}
                            style={{ color: objColor, fontFamily: objFontFamily }}
                            className="text-xs font-black tracking-tight focus:outline-none w-full border-none p-0 focus:ring-0 leading-tight bg-transparent"
                            placeholder="Type Title..."
                          />
                        </div>

                        <textarea
                          value={obj.content || ""}
                          onChange={(e) => {
                            const nextContent = e.target.value;
                            setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, content: nextContent } : o));
                          }}
                          onFocus={() => setActiveSelectedObjId(obj.id)}
                          style={{
                            color: objColor,
                            fontFamily: objFontFamily,
                            fontSize: `${objFontSize}px`,
                            fontWeight: objFontWeight,
                            fontStyle: objFontStyle,
                            scrollbarColor: `${objColor} transparent`,
                          }}
                          className="leading-relaxed grow overflow-y-auto pr-1 select-text scrollbar-thin border-none p-0 focus:outline-none focus:ring-0 resize-none bg-transparent"
                          placeholder="Type content or write your notes directly here..."
                        />

                        <div className="mt-2.5 border-t pt-2 flex items-center justify-between text-[9px] font-mono select-none" style={{ borderTopColor: objColor }}>
                          <span style={{ color: objColor, opacity: 0.65 }}>EDIT INLINE MSG</span>
                          <span className="uppercase font-black" style={{ color: objColor }}>Notice ID: {obj.id.slice(-6)}</span>
                        </div>
                      </div>
                    );
                  } else if (obj.type === "webpage") {
                    const isCovered = activeDragId !== null || activeResizeId !== null || paintMode !== 'pan';
                    objectContentBody = (
                      <WebpageBrowserObject
                        obj={obj}
                        objColor={objColor}
                        objFontFamily={objFontFamily}
                        setKioskObjects={setKioskObjects}
                        setActiveSelectedObjId={setActiveSelectedObjId}
                        isCovered={isCovered}
                        showAlertNotification={showAlertNotification}
                        currentTimeStr={currentTimeStr}
                        currentPeriod={currentPeriod}
                        currentTransition={currentTransition}
                        periodRemainingSeconds={periodRemainingSeconds}
                        nextItemName={nextItemName}
                        items={items}
                        activeIdx={activeIdx}
                      />
                    );
                  } else if (obj.type === "gimp-whiteboard") {
                    objectContentBody = (
                      <GimpWhiteboard
                        obj={obj}
                        objColor={objColor}
                        objFontFamily={objFontFamily}
                        setKioskObjects={setKioskObjects}
                        setActiveSelectedObjId={setActiveSelectedObjId}
                        activeSelectedObjId={activeSelectedObjId}
                        showAlertNotification={showAlertNotification}
                      />
                    );
                  } else if (obj.type === "clock") {
                    const formattedTime = formatKioskClock(activeDate, kioskShowSeconds, kioskIs24Hour);
                    const dateString = activeDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
                    objectContentBody = (
                      <div className="p-4 flex flex-col items-center justify-center h-full bg-white text-center select-none" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <Clock className="w-10 h-10 mb-2 animate-pulse shrink-0" style={{ color: objColor }} />
                        <span className="text-4xl font-extrabold tracking-widest font-mono leading-none">{formattedTime}</span>
                        <span className="text-[10px] uppercase font-bold opacity-80 tracking-wide mt-2">{dateString}</span>
                      </div>
                    );
                  } else if (obj.type === "current-activity") {
                    const activeTitle = currentPeriod 
                      ? (currentPeriod.name || "Class Session") 
                      : currentTransition 
                        ? (currentTransition.name || "Transition / Intermission") 
                        : "STABLE INACTIVE ENVIRONMENT";
                    
                    const subtitleText = currentPeriod?.subtitle || currentTransition?.name || "";
                    const totalSecVal = activeSubTimer
                      ? activeSubTimer.duration * 60
                      : currentTransition
                        ? currentTransition.duration * 60
                        : currentPeriod
                          ? currentPeriod.subTimers.reduce((acc, st) => acc + st.duration, 0) * 60
                          : 300;

                    const remainSecVal = activeSubTimer
                      ? subTimerRemainingSeconds
                      : currentTransition
                        ? periodRemainingSeconds
                        : currentPeriod
                          ? periodRemainingSeconds
                          : 0;

                    const progressVal = totalSecVal > 0 
                      ? Math.max(0, Math.min(100, 100 - (remainSecVal / totalSecVal) * 100))
                      : 0;

                    objectContentBody = (
                      <div className="p-4 flex flex-col h-full bg-white select-none justify-between" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <div className="flex items-center justify-between border-b pb-2 shrink-0" style={{ borderBottomColor: `${objColor}45` }}>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Activity className="w-4 h-4 shrink-0 animate-pulse" style={{ color: objColor }} />
                            <div className="min-w-0">
                              <h4 className="text-[11px] font-black tracking-wider uppercase truncate" style={{ color: objColor }}>
                                {obj.title || "CURRENT ACTIVITY TRACKER"}
                              </h4>
                              <p className="text-[9px] font-bold opacity-75 truncate" style={{ color: objColor }}>Active Course Schedule Info</p>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-center justify-center grow py-2 select-text">
                          <span className="text-xl font-black uppercase text-center leading-tight mb-0.5 max-w-full truncate" style={{ color: objColor }}>
                            {activeTitle}
                          </span>
                          {subtitleText && (
                            <span className="text-[10px] opacity-75 font-bold text-center italic truncate max-w-full">
                              "{subtitleText}"
                            </span>
                          )}
                          
                          <div className="w-full mt-3 h-2 bg-slate-100 rounded-none overflow-hidden border grow-0" style={{ borderColor: `${objColor}50` }}>
                            <div 
                              className="h-full transition-all duration-1000" 
                              style={{ 
                                width: `${progressVal}%`, 
                                backgroundColor: objColor 
                              }} 
                            />
                          </div>

                          <div className="w-full flex items-center justify-between mt-1.5 text-[9px] font-bold opacity-80">
                            <span>Elapsed: {Math.round(progressVal)}%</span>
                            <span>Remaining: {formatTimeSeconds(remainSecVal)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  } else if (obj.type === "presentation-title") {
                    objectContentBody = (
                      <div className="p-4 flex flex-col items-center justify-center h-full bg-white text-center select-none" style={{ color: objColor, fontFamily: objFontFamily }}>
                        <h2 className="text-3xl font-black uppercase tracking-tight leading-snug break-words max-w-full" style={{ color: objColor }}>
                          {obj.content || obj.title || kioskHeader}
                        </h2>
                        <div className="h-0.5 w-16 mt-2.5 transition-all" style={{ backgroundColor: objColor }} />
                        <span className="text-[8.5px] uppercase tracking-widest font-bold opacity-70 mt-1.5">Shared Presentation Space</span>
                      </div>
                    );
                  } else if (obj.type === "media") {
                    const isVideoOption = obj.content && (obj.content.includes("youtube.com") || obj.content.includes("youtu.be") || obj.content.includes("embed") || obj.content.startsWith("http"));
                    objectContentBody = (
                      <div className="w-full h-full bg-slate-50 relative flex flex-col justify-between" style={{ color: objColor, fontFamily: objFontFamily }}>
                        {isVideoOption ? (
                          <iframe 
                            src={obj.content} 
                            className="w-full h-full border-none pointer-events-auto"
                            title="Media Frame Monitor"
                            referrerPolicy="no-referrer"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center font-mono text-xs select-none" style={{ color: objColor }}>
                            <PlayCircle className="w-10 h-10 mb-2 opacity-80 shrink-0" />
                            <span className="font-extrabold uppercase tracking-wider">{obj.title || "MEDIA PLAYER"}</span>
                            <p className="text-[9.5px] mt-2 opacity-80 max-w-xs">Double-click title or click edit to set a custom YouTube embed or video URL!</p>
                            {obj.content && (
                              <div className="mt-2 text-[9px] py-1 px-1.5 bg-white border truncate max-w-full font-mono font-bold" style={{ borderColor: objColor }}>
                                {obj.content}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const isCurrentlyDragged = activeDragId === obj.id;

                  return (
                    <div
                      key={obj.id}
                      onPointerDown={(e) => {
                        handleObjectPointerDown(e, obj.id);
                      }}
                      style={{
                        position: "absolute",
                        left: `${obj.x}px`,
                        top: `${obj.y}px`,
                        width: `${obj.width}px`,
                        height: `${obj.isCollapsed ? 38 : obj.height}px`,
                        zIndex: isCurrentlyDragged ? 100 : selectedObjectIds.includes(obj.id) ? 46 : activeSelectedObjId === obj.id ? 45 : 30,
                        borderColor: selectedObjectIds.includes(obj.id) ? "#EF103B" : objColor,
                        fontFamily: objFontFamily,
                        color: selectedObjectIds.includes(obj.id) ? "#EF103B" : objColor,
                        outline: selectedObjectIds.includes(obj.id)
                          ? `3px dashed #EF103B`
                          : activeSelectedObjId === obj.id
                            ? `2px dashed ${objColor}`
                            : undefined,
                        outlineOffset: "2px",
                      }}
                      className={`group/card rounded-none border transition-[box-shadow,transform] shadow-lg flex flex-col select-none bg-white cursor-grab active:cursor-grabbing hover:shadow-xl hover:scale-[1.002] ${
                        obj.isCollapsed ? "overflow-hidden" : ""
                      } ${
                        isCurrentlyDragged 
                          ? "outline outline-2 outline-indigo-600 outline-offset-2 ring-8 ring-indigo-600/10 scale-[1.01]" 
                          : selectedObjectIds.includes(obj.id)
                            ? "outline outline-2 outline-indigo-600 outline-offset-2 ring-8 ring-indigo-600/10 scale-[1.005]"
                            : ""
                      }`}
                    >
                      {/* Drag Friendly Header */}
                      <div
                        onPointerDown={(e) => handleObjectPointerDown(e, obj.id)}
                        style={{
                          backgroundColor: "#FFFFFF",
                          borderBottomColor: objColor,
                          color: objColor,
                          fontFamily: objFontFamily,
                        }}
                        className="px-3 py-1.5 flex items-center justify-between cursor-grab active:cursor-grabbing border-b select-none min-h-[37px]"
                        title={obj.isLocked ? "Whiteboard Card is LOCKED and pinned." : "Drag card anywhere by its title bar"}
                      >
                        <div className="flex items-center gap-1.5 min-w-0" onClick={(e) => e.stopPropagation()}>
                          <span 
                            style={{ backgroundColor: obj.isLocked ? "#EF103B" : objColor }}
                            className={`h-2.5 w-2.5 rounded-full ${isCurrentlyDragged ? "animate-ping" : ""} shrink-0`} 
                          />
                          
                          {editingTitleObjId === obj.id ? (
                            <input
                              type="text"
                              value={editingTitleTemp}
                              onChange={(e) => setEditingTitleTemp(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (editingTitleTemp.trim()) {
                                    setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, title: editingTitleTemp.trim() } : o));
                                  }
                                  setEditingTitleObjId(null);
                                } else if (e.key === 'Escape') {
                                  setEditingTitleObjId(null);
                                }
                              }}
                              onBlur={() => {
                                if (editingTitleTemp.trim()) {
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, title: editingTitleTemp.trim() } : o));
                                }
                                setEditingTitleObjId(null);
                              }}
                              autoFocus
                              className="text-[10px] font-black uppercase tracking-wider bg-transparent outline-none border-b max-w-[150px] px-0.5 font-sans"
                              style={{ color: objColor, borderColor: objColor }}
                            />
                          ) : (
                            <span 
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setEditingTitleTemp(obj.title || getObjFriendlyName(obj.id));
                                setEditingTitleObjId(obj.id);
                              }}
                              className="text-[10px] font-black uppercase tracking-wider line-clamp-1 max-w-[150px] cursor-text hover:bg-slate-100/80 px-1 py-0.5 rounded-xs font-sans"
                              style={{ color: objColor }}
                              title="Double-click to rename this object"
                            >
                              {obj.isLocked ? `🔒 ${obj.title || getObjFriendlyName(obj.id)}` : obj.title || getObjFriendlyName(obj.id)}
                            </span>
                          )}
                        </div>

                        {/* Interactive Greenlight Board Tools buttons */}
                        <div className="flex items-center gap-1 shrink-0 select-none" onClick={(e) => e.stopPropagation()}>
                          {/* DECLUTTER TOGGLE BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, decluttered: !o.decluttered } : o));
                            }}
                            style={{ 
                              borderColor: obj.decluttered ? "#10B981" : objColor, 
                              color: obj.decluttered ? "#10B981" : objColor,
                              backgroundColor: obj.decluttered ? "#ECFDF5" : "transparent"
                            }}
                            className="p-0.5 rounded-none transition-all border shrink-0"
                            title={obj.decluttered ? "Undeclutter card (show editing tools)" : "Declutter card (hide editing menus and reduce text)"}
                          >
                            {obj.decluttered ? (
                              <Eye className="w-3 h-3 text-emerald-600 animate-fadeIn" />
                            ) : (
                              <EyeOff className="w-3 h-3" />
                            )}
                          </button>

                          {/* LOCK TOGGLE SWITCH TOOL */}
                          <button
                            type="button"
                            onClick={() => handleToggleLockObject(obj.id)}
                            style={{ borderColor: objColor, color: obj.isLocked ? "#EF103B" : objColor }}
                            className={`p-0.5 rounded-none hover:bg-slate-50 transition-all border shrink-0`}
                            title={obj.isLocked ? "Whiteboard Card is LOCKED (click to unlock)" : "Whiteboard Card is UNLOCKED (click to lock layout pin)"}
                          >
                            {obj.isLocked ? (
                              <Lock className="w-3 h-3" stroke="#EF103B" />
                            ) : (
                              <Unlock className="w-3 h-3" />
                            )}
                          </button>

                          {!obj.decluttered && (
                            <>
                              {/* Draggable position indicator badge */}
                              <div 
                                style={{ borderColor: `${objColor}40`, color: objColor }}
                                className="text-[8px] font-mono px-1 py-0.5 rounded-none border bg-slate-50/50 scale-[0.9]"
                              >
                                X:{obj.x} Y:{obj.y}
                              </div>

                              {/* PENCIL/EDIT ATTR TOOL */}
                              <button
                                type="button"
                                onClick={() => startEditingCard(obj)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="p-0.5 rounded-none hover:bg-slate-50 transition-all border shrink-0"
                                title="Edit detailed attributes (Title, Description, ColorTheme)"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>

                              {/* COLLAPSE/EXPAND TOGGLE CHEVRON */}
                              <button
                                type="button"
                                onClick={() => handleToggleCollapseObject(obj.id)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="p-0.5 rounded-none hover:bg-slate-50 transition-all border shrink-0"
                                title={obj.isCollapsed ? "Expand card contents" : "Collapse card contents (compact header)"}
                              >
                                {obj.isCollapsed ? (
                                  <ChevronDown className="w-3 h-3" />
                                ) : (
                                  <ChevronUp className="w-3 h-3" />
                                )}
                              </button>

                              {/* DUPLICATE/CLONE ACTION BUTTON */}
                              <button
                                type="button"
                                onClick={() => handleDuplicateObject(obj.id)}
                                style={{ borderColor: objColor, color: objColor }}
                                className="p-0.5 rounded-none hover:bg-slate-50 transition-all border shrink-0"
                                title="Duplicate/Clone this whiteboard object exactly"
                              >
                                <Copy className="w-3 h-3" />
                              </button>

                              {/* LAYER ORDER TOGGLES (STACKING ORDER) */}
                              <div className="flex items-center border scale-[0.94]" style={{ borderColor: objColor }}>
                                <button
                                  type="button"
                                  onClick={() => handleBringToFront(obj.id)}
                                  style={{ color: objColor }}
                                  className="px-1 py-0.5 rounded-none hover:bg-slate-50 transition-all text-[8px] font-bold border-r"
                                  title="Bring to Front layer depth"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSendToBack(obj.id)}
                                  style={{ color: objColor }}
                                  className="px-1 py-0.5 rounded-none hover:bg-slate-50 transition-all text-[8px] font-bold"
                                  title="Send to Back layer depth"
                                >
                                  ▼
                                </button>
                              </div>

                              {/* Minimize / Expand Font Toolbar Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, toolbarMinimized: !isToolbarMinimized } : o));
                                }}
                                style={{ borderColor: objColor, color: objColor }}
                                className="p-0.5 rounded-none hover:bg-slate-50 transition-all border shrink-0"
                                title="Toggle Font/Color Customized Tools Toolbar"
                              >
                                <SlidersHorizontal className="w-3 h-3" />
                              </button>

                              {/* Deletion closed tag handler */}
                              <button
                                type="button"
                                onClick={() => {
                                  // If they delete an object, uncheck corresponding bottom visibility switches
                                  if (obj.type === 'countdown') setKioskShowCountdown(false);
                                  if (obj.type === 'weather') setKioskShowWeather(false);
                                  if (obj.type === 'timetable') setKioskShowGridBoard(false);
                                  if (obj.type === 'bulletins-list') setKioskShowAnnouncements(false);
                                  if (obj.type === 'custom-widget') setKioskShowCustomWidgets(false);

                                  setKioskObjects(prev => prev.filter(o => o.id !== obj.id));
                                  showAlertNotification(`Removed ${getObjFriendlyName(obj.id)} from the workspace table.`);
                                }}
                                className="p-0.5 rounded-none hover:bg-rose-50 hover:text-rose-600 text-slate-500 transition-colors cursor-pointer border border-transparent hover:border-rose-150 shrink-0"
                                title="Close object"
                              >
                                <X className="w-3 h-3" stroke={objColor} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* --- CUSTOMIZABLE INLINE FONT AND COLOR TOOLBAR --- */}
                      {obj.decluttered || obj.isCollapsed ? null : (isToolbarMinimized && activeSelectedObjId !== obj.id) ? (
                        <div 
                          className="flex items-center justify-between px-3 py-1 text-[8.5px] bg-slate-50 border-b cursor-pointer select-none font-mono"
                          style={{ borderBottomColor: objColor, color: objColor }}
                          onClick={() => {
                            setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, toolbarMinimized: false } : o));
                          }}
                          title="Click to expand font & color custom control toolbar"
                        >
                          <span className="font-bold flex items-center gap-1.5">
                            <Sliders className="w-2.5 h-2.5" /> FONT CONTROL TOOLBAR (MINIMIZED)
                          </span>
                          <span className="px-1 border text-[7.5px] font-black" style={{ borderColor: objColor }}>[EXPAND]</span>
                        </div>
                      ) : (
                        <div 
                          className="flex flex-col gap-2 p-2 bg-slate-50 border-b select-none text-[10px] font-mono shrink-0"
                          style={{ borderBottomColor: objColor, color: objColor }}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {/* Font Family selector (all monospace) */}
                            <div className="flex flex-col gap-0.5 min-w-[100px]">
                              <label className="text-[7.5px] uppercase tracking-wider font-bold opacity-80">Font Family</label>
                              <select
                                value={objFontFamily}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, fontFamily: val } : o));
                                }}
                                style={{ borderColor: objColor, color: objColor, fontFamily: objFontFamily }}
                                className="px-1 py-0.5 bg-white border rounded-none text-[10px] outline-none cursor-pointer"
                              >
                                <option value="monospace">Default Mono</option>
                                <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
                                <option value="'Courier New', Courier, monospace">Courier New</option>
                                <option value="'Fira Code', monospace">Fira Code</option>
                                <option value="'Lucida Console', Monaco, monospace">Lucida Console</option>
                              </select>
                            </div>

                            {/* Proportional Scaling multiplier slider */}
                            <div className="flex flex-col gap-0.5 w-[85px]">
                              <label className="text-[7.5px] uppercase tracking-wider font-bold opacity-80">Scaling ({objScale}%)</label>
                              <input
                                type="range"
                                min="50"
                                max="250"
                                step="5"
                                value={objScale}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10);
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, fontSize: val } : o));
                                }}
                                style={{ accentColor: objColor }}
                                className="w-full h-4 cursor-pointer"
                              />
                            </div>

                            {/* FontWeight and Style modifiers */}
                            <div className="flex flex-col gap-0.5">
                              <label className="text-[7.5px] uppercase tracking-wider font-bold opacity-80">Style</label>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextWeight = objFontWeight === "bold" ? "normal" : "bold";
                                    setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, fontWeight: nextWeight } : o));
                                  }}
                                  style={{
                                    borderColor: objColor,
                                    backgroundColor: objFontWeight === "bold" ? objColor : "transparent",
                                    color: objFontWeight === "bold" ? "#FFFFFF" : objColor
                                  }}
                                  className="px-1.5 py-0.5 border font-bold rounded-none text-[8.5px] transition-all"
                                  title="Toggle Bold style"
                                >
                                  B
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextStyle = objFontStyle === "italic" ? "normal" : "italic";
                                    setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, fontStyle: nextStyle } : o));
                                  }}
                                  style={{
                                    borderColor: objColor,
                                    backgroundColor: objFontStyle === "italic" ? objColor : "transparent",
                                    color: objFontStyle === "italic" ? "#FFFFFF" : objColor
                                  }}
                                  className="px-1.5 py-0.5 border italic rounded-none text-[8.5px] transition-all"
                                  title="Toggle Italic style"
                                >
                                  I
                                </button>
                              </div>
                            </div>

                            {/* Color Selector: input field AND dropper */}
                            <div className="flex flex-col gap-0.5">
                              <label className="text-[7.5px] uppercase tracking-wider font-bold opacity-80 font-mono">Hex & Dropper</label>
                              <div className="flex items-center gap-1">
                                {/* Hex input code */}
                                <input
                                  type="text"
                                  value={objColor}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, color: val } : o));
                                  }}
                                  style={{ borderColor: objColor, color: objColor }}
                                  className="w-16 px-1 py-0.5 bg-white border text-center font-mono rounded-none text-[9px] outline-none"
                                  placeholder="#FF8DA1"
                                />
                                {/* Standard system Dropper component */}
                                <div 
                                  className="relative w-5 h-5 border rounded-none overflow-hidden shrink-0 cursor-pointer" 
                                  style={{ borderColor: objColor }}
                                >
                                  <input
                                    type="color"
                                    value={objColor.startsWith('#') && objColor.length === 7 ? objColor : '#FF8DA1'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, color: val } : o));
                                    }}
                                    className="absolute inset-0 w-full h-full p-0 m-0 border-0 outline-none cursor-pointer scale-150"
                                    title="Dropper spectrum color selector picker"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Minimize action */}
                            <div className="ml-auto align-self-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setKioskObjects(prev => prev.map(o => o.id === obj.id ? { ...o, toolbarMinimized: true } : o));
                                }}
                                style={{ borderColor: objColor, color: objColor }}
                                className="px-1.5 py-0.5 border rounded-none text-[8px] hover:bg-slate-100 transition-colors"
                              >
                                MINIMIZE
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Card Content body with 100% proportional scaling */}
                      {!obj.isCollapsed && (
                        <div 
                          className="grow overflow-hidden select-text relative w-full h-full"
                          style={{
                            fontWeight: objFontWeight,
                            fontStyle: objFontStyle,
                          }}
                        >
                          <div
                            style={{
                              transform: `scale(${finalScale})`,
                              transformOrigin: 'top left',
                              width: `${def.width}px`,
                              height: `${obj.type === "individual-card" ? (contentAreaHeight / finalScale) : defContentAreaHeight}px`,
                              overflowY: "auto",
                              overflowX: "hidden",
                              position: "absolute",
                              left: `${Math.max(0, (obj.width - def.width * finalScale) / 2)}px`,
                              top: `${obj.type === "individual-card" ? 0 : Math.max(0, (contentAreaHeight - defContentAreaHeight * finalScale) / 2)}px`,
                            }}
                            className="scrollbar-thin"
                          >
                            {objectContentBody}
                          </div>
                        </div>
                      )}

                      {/* --- CUSTOMIZABLE POPUP RESIZE HANDLE REGIONS (8-directions) --- */}
                      {!obj.decluttered && (
                        <div className="absolute inset-0 pointer-events-none select-none z-45">
                          {/* Top-Left Corner Resizer (NW) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'nw')}
                            style={{ borderColor: objColor }}
                            className="absolute -top-1 -left-1 w-3.5 h-3.5 cursor-nwse-resize pointer-events-auto group/resize bg-white border-2 shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-indigo-50 hover:scale-110 active:bg-indigo-150 z-50 rounded-none animate-fade-in"
                            title="Drag diagonal NW to resize"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100" style={{ color: objColor }}>↖</span>
                          </div>

                          {/* Top-Right Corner Resizer (NE) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'ne')}
                            style={{ borderColor: objColor }}
                            className="absolute -top-1 -right-1 w-3.5 h-3.5 cursor-nesw-resize pointer-events-auto group/resize bg-white border-2 shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-indigo-50 hover:scale-110 active:bg-indigo-150 z-50 rounded-none animate-fade-in"
                            title="Drag diagonal NE to resize"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100" style={{ color: objColor }}>↗</span>
                          </div>

                          {/* Bottom-Left Corner Resizer (SW) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'sw')}
                            style={{ borderColor: objColor }}
                            className="absolute -bottom-1 -left-1 w-3.5 h-3.5 cursor-nesw-resize pointer-events-auto group/resize bg-white border-2 shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-indigo-50 hover:scale-110 active:bg-indigo-150 z-50 rounded-none animate-fade-in"
                            title="Drag diagonal SW to resize"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100" style={{ color: objColor }}>↙</span>
                          </div>

                          {/* Bottom-Right Corner Resizer (SE) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'se')}
                            style={{ borderColor: objColor }}
                            className="absolute -bottom-1 -right-1 w-3.5 h-3.5 cursor-nwse-resize pointer-events-auto group/resize bg-white border-2 shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-indigo-50 hover:scale-110 active:bg-indigo-150 z-50 rounded-none animate-fade-in"
                            title="Drag diagonal SE to resize"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100" style={{ color: objColor }}>↘</span>
                          </div>

                          {/* Top Edge Resizer (N) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'n')}
                            style={{ borderColor: objColor }}
                            className="absolute -top-1 left-1/2 -translate-x-1/2 w-8 h-2 cursor-ns-resize pointer-events-auto group/resize bg-white border shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-slate-50 hover:scale-110 active:bg-indigo-100 z-50 rounded-none animate-fade-in"
                            title="Drag N center vertical to resize height"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100 leading-none" style={{ color: objColor }}>↕</span>
                          </div>

                          {/* Bottom Edge Resizer (S) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 's')}
                            style={{ borderColor: objColor }}
                            className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-2 cursor-ns-resize pointer-events-auto group/resize bg-white border shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-slate-50 hover:scale-110 active:bg-indigo-100 z-50 rounded-none animate-fade-in"
                            title="Drag S center vertical to resize height"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100 leading-none" style={{ color: objColor }}>↕</span>
                          </div>

                          {/* Left Edge Resizer (W) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'w')}
                            style={{ borderColor: objColor }}
                            className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-8 cursor-ew-resize pointer-events-auto group/resize bg-white border shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-slate-50 hover:scale-110 active:bg-indigo-100 z-50 rounded-none animate-fade-in"
                            title="Drag W center horizontal to resize width"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100 leading-none" style={{ color: objColor }}>↔</span>
                          </div>

                          {/* Right Edge Resizer (E) */}
                          <div
                            onPointerDown={(e) => handleObjectResizePointerDown(e, obj.id, 'e')}
                            style={{ borderColor: objColor }}
                            className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 w-2 h-8 cursor-ew-resize pointer-events-auto group/resize bg-white border shadow-sm transition-all duration-150 scale-50 opacity-0 group-hover/card:opacity-100 group-hover/card:scale-100 flex items-center justify-center hover:bg-slate-50 hover:scale-110 active:bg-indigo-100 z-50 rounded-none animate-fade-in"
                            title="Drag E center horizontal to resize width"
                          >
                            <span className="text-[7.5px] font-bold pointer-events-none opacity-0 group-hover/resize:opacity-100 leading-none" style={{ color: objColor }}>↔</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            
            {/* Visual bottom status banner watermark inside the viewport frame */}
            <div className="absolute bottom-3 right-3 py-1 px-2 rounded-lg bg-slate-950/80 border border-slate-800 backdrop-blur-xs text-[9px] font-semibold text-slate-500 font-mono flex items-center gap-1.5 pointer-events-none select-none z-10">
              <span>● TABLE ENVIRONMENT:</span>
              <span className="text-indigo-400 uppercase font-black">{paintMode}</span>
              <span>| ZOOM:</span>
              <span className="text-white">{Math.round(canvasZoom * 100)}%</span>
            </div>

            {/* Hint watermark banner instruction inside board */}
            <div className="absolute top-3 left-3 py-1 px-2 rounded-lg bg-indigo-950/60 border border-indigo-900/50 text-[9.5px] font-semibold text-indigo-200 pointer-events-none select-none z-10 max-w-[280px]">
              <strong>HINT:</strong> Double-tap or double-click any object's header to toggle dragging! Use trackpad scroll wheel to zoom the table.
            </div>
          </div>

        {/* Floating customization popup modal for cards editorial */}
        <AnimatePresence>
          {activeEditingObjId && (
            <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-slate-910 bg-slate-900 border border-slate-800 p-6 rounded-2xl w-full max-w-md shadow-2xl text-white"
              >
                <div className="flex items-center justify-between mb-4 border-b pb-3 border-slate-800">
                  <h3 className="text-sm font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5 select-none">
                    <Pencil className="w-4 h-4 text-indigo-400" />
                    Board Notice Editor
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveEditingObjId(null)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block text-slate-400 font-bold mb-1.5 uppercase tracking-wide text-[10px]">
                      Notice Title:
                    </label>
                    <input
                      type="text"
                      className="w-full bg-slate-950 border border-slate-850 rounded-lg p-2 text-white focus:outline-none focus:border-indigo-500 font-bold"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 font-bold mb-1.5 uppercase tracking-wide text-[10px]">
                      {kioskObjects.find(o => o.id === activeEditingObjId)?.type === 'media' || kioskObjects.find(o => o.id === activeEditingObjId)?.type === 'webpage'
                        ? "Embed Page/Video Link or Webpage URL:"
                        : kioskObjects.find(o => o.id === activeEditingObjId)?.type === 'presentation-title'
                          ? "Custom Presentation Text Content:"
                          : "Detailed description:"}
                    </label>
                    <textarea
                      rows={5}
                      className="w-full bg-slate-950 border border-slate-850 rounded-lg p-2 text-white focus:outline-none focus:border-indigo-500 font-medium leading-relaxed"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 font-bold mb-1.5 uppercase tracking-wide text-[10px] select-none">
                      Color styling themes:
                    </label>
                    <div className="flex items-center gap-2">
                      {[
                        { color: '#312E81', name: 'Navy' },
                        { color: '#111827', name: 'Charcoal' },
                        { color: '#581C87', name: 'Purple' },
                        { color: '#064E3B', name: 'Emerald' },
                        { color: '#701A75', name: 'Fuchsia' },
                        { color: '#0369A1', name: 'Sky Blue' },
                      ].map(item => (
                        <button
                          key={item.color}
                          type="button"
                          onClick={() => setEditBgColor(item.color)}
                          style={{ backgroundColor: item.color }}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                            editBgColor === item.color ? 'border-white scale-110 ring-2 ring-indigo-500/25 shadow-lg' : 'border-transparent'
                          }`}
                          title={item.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveEditingObjId(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-950 hover:bg-slate-800 text-slate-400 border border-slate-850 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => saveEditingCard(activeEditingObjId)}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white shadow-md cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
        </>
        ) : (
        <div
          style={{
            zoom: kioskTextScale,
            WebkitZoom: kioskTextScale,
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10 items-stretch"
        >
          {kioskWidgetOrder.map((widgetId) => {
            // Check visibility conditions
            let isWidgetVisible = false;
            if (widgetId === "countdown" && kioskShowCountdown)
              isWidgetVisible = true;
            if (widgetId === "weather" && kioskShowWeather) isWidgetVisible = true;
            if (
              widgetId === "announcements" &&
              kioskShowAnnouncements &&
              kioskAnnouncements.length > 0
            )
              isWidgetVisible = true;
            if (widgetId === "timetable" && kioskShowGridBoard)
              isWidgetVisible = true;
            if (
              widgetId === "custom" &&
              kioskShowCustomWidgets &&
              kioskCustomWidgets.length > 0
            )
              isWidgetVisible = true;

            if (!isWidgetVisible) return null;

            const colSpan = kioskWidgetSpans[widgetId] || 12;

            return (
              <div
                key={`kiosk-widget-${widgetId}`}
                draggable
                onDragStart={(e) => handleWidgetDragStart(e, widgetId)}
                onDragOver={(e) => handleWidgetDragOver(e, widgetId)}
                onDragEnd={handleWidgetDragEnd}
                className={`col-span-12 ${getLgColSpanClass(colSpan)} relative rounded-2xl transition-all duration-300 group/kiosk-widget h-full`}
              >
                {/* Visual border highlight during drag */}
                {draggedWidgetId === widgetId && (
                  <div className="absolute inset-0 bg-indigo-500/10 border-2 border-indigo-500/50 border-dashed rounded-2xl z-40 pointer-events-none" />
                )}

                {/* Aesthetic HUD Controller for quick rearrangement & layout grid snapping */}
                <div
                  className={`absolute top-3 right-3 flex items-center gap-1 opacity-0 group-hover/kiosk-widget:opacity-100 transition-opacity duration-200 z-30 p-1.5 rounded-xl border backdrop-blur-md shadow-xs ${
                    isDay
                      ? "bg-white/95 border-slate-200/80"
                      : "bg-slate-900/95 border-slate-800"
                  }`}
                >
                  {/* Drag Gripper */}
                  <div
                    className="px-1.5 cursor-grab active:cursor-grabbing text-slate-400 hover:text-indigo-400"
                    title="Drag to reorder position in grid"
                  >
                    <span className="text-xs font-mono font-bold select-none cursor-grab">
                      ☰
                    </span>
                  </div>

                  {/* Shifter Arrows */}
                  <button
                    type="button"
                    onClick={() => handleWidgetMove(widgetId, "left")}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-bold text-slate-400 hover:text-slate-705 dark:hover:text-slate-200 cursor-pointer"
                    title="Shift earlier in order"
                  >
                    ←
                  </button>

                  <button
                    type="button"
                    onClick={() => handleWidgetMove(widgetId, "right")}
                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-[10px] font-bold text-slate-400 hover:text-indigo-400 dark:hover:text-slate-200 cursor-pointer"
                    title="Shift later in order"
                  >
                    →
                  </button>

                  <span className="h-3.5 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1" />

                  {/* Snapping Sizers */}
                  {[3, 4, 6, 8, 12].map((size) => (
                    <button
                      key={`size-btn-${widgetId}-${size}`}
                      type="button"
                      onClick={() => {
                        setKioskWidgetSpans((prev) => ({
                          ...prev,
                          [widgetId]: size,
                        }));
                      }}
                      className={`px-1.5 py-0.5 rounded text-[8px] font-black font-mono transition-all cursor-pointer ${
                        colSpan === size
                          ? "bg-indigo-600 text-white font-extrabold"
                          : "text-slate-400 hover:text-slate-705 dark:hover:text-slate-200"
                      }`}
                      title={`Snap width to ${Math.round((size / 12) * 100)}% of grid`}
                    >
                      {size === 12 ? "FULL" : `${size}/12`}
                    </button>
                  ))}
                </div>

                {/* Widget Rendering Area */}
                {widgetId === "countdown" && (
                  <div
                    style={{
                      borderColor: isUnderWarningThreshold
                        ? isDay
                          ? "#F59E0B"
                          : "#EF4444"
                        : isDay
                          ? "#E2E8F0"
                          : "#1E293B",
                    }}
                    className={`p-6 rounded-2xl border transition-all duration-300 relative flex flex-col justify-between min-h-[300px] h-full overflow-hidden ${
                      isUnderWarningThreshold
                        ? isDay
                          ? "bg-amber-50/90 shadow-xs"
                          : "bg-[radial-gradient(ellipse_at_top_right,rgba(239,68,68,0.15),#070C18_75%)] shadow-lg"
                        : isDay
                          ? "bg-white shadow-xs text-slate-800"
                          : "bg-slate-900/40 text-slate-100 shadow-md"
                    }`}
                  >
                    {/* Blinking alert halo */}
                    {isUnderWarningThreshold && (
                      <div className="absolute top-4 right-4 w-3.5 h-3.5 rounded-full bg-red-500 animate-ping" />
                    )}

                    {/* Countdown header */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <span
                          className={`px-2.5 py-1 text-[10px] font-extrabold uppercase rounded-lg tracking-widest border ${
                            isUnderWarningThreshold
                              ? "bg-red-500/20 text-red-500 border-red-500/35 animate-pulse"
                              : isDay
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-indigo-500/10 text-indigo-300 border-indigo-500/20"
                          }`}
                        >
                          {timingMode === "stopwatch"
                            ? "⏱️ RUN STOPWATCH"
                            : "ACTIVE PERIOD"}
                        </span>
                        {isUnderWarningThreshold && (
                          <span className="text-[10px] font-black text-red-500 uppercase tracking-widest flex items-center gap-1 animate-bounce">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            TRANSITION PENDING
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h2
                          className={`text-3xl md:text-4xl font-black tracking-tight flex items-center gap-2.5 ${
                            isDay ? "text-slate-900" : "text-white"
                          }`}
                        >
                          {timingMode === "stopwatch"
                            ? "RUN SEQUENCE BLOCK"
                            : activeSectionTitle}
                        </h2>
                        {activeSubTimer && (
                          <p
                            className={`text-sm font-semibold flex items-center gap-1.5 pt-1 ${
                              isDay ? "text-slate-600" : "text-slate-450"
                            }`}
                          >
                            <span className="w-2 h-2 rounded-full bg-indigo-500" />
                            Sub-Task:{" "}
                            <strong
                              className={
                                isDay ? "text-indigo-900" : "text-indigo-300"
                              }
                            >
                              {activeSubTimer.name}
                            </strong>
                            <span
                              className={`text-[11px] px-1.5 py-0.5 rounded font-mono font-bold border ${
                                isDay
                                  ? "bg-indigo-50 text-indigo-600 border-indigo-100"
                                  : "bg-indigo-500/10 text-indigo-400 border-indigo-500/15"
                              }`}
                            >
                              {activeSubTimer.duration}m
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* LARGE COUNTDOWN DIGITS */}
                    <div className="my-6">
                      <span
                        className={`font-mono text-5xl md:text-7xl font-extrabold tracking-tighter block tabular-nums text-variant-numeric: tabular-nums ${
                          isUnderWarningThreshold
                            ? isDay
                              ? "text-amber-600"
                              : "text-red-400 animate-pulse"
                            : isDay
                              ? "text-slate-900"
                              : "text-indigo-100"
                        }`}
                      >
                        {formatTimeSeconds(activeRemainingSecs)}
                      </span>
                      <span
                        className={`text-[10.5px] font-bold uppercase tracking-widest block mt-1 ${
                          isDay ? "text-slate-500" : "text-slate-450"
                        }`}
                      >
                        Time remaining until next layout cycle signal
                      </span>
                    </div>

                    {/* PROGRESS BAR OUTLINE */}
                    <div className="space-y-2 mt-auto">
                      <div
                        className={`flex justify-between items-center text-[10px] font-bold ${
                          isDay ? "text-slate-600" : "text-slate-450"
                        }`}
                      >
                        <span className="uppercase tracking-widest">
                          ACTIVE PORTION PROGRESS
                        </span>
                        <span className="font-mono">
                          {Math.round(progressPercent)}% ELAPSED
                        </span>
                      </div>
                      <div
                        className={`w-full h-3 rounded-full overflow-hidden border p-0.5 ${
                          isDay
                            ? "bg-slate-100 border-slate-200"
                            : "bg-slate-950 border-slate-800"
                        }`}
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-1000 ${
                            isUnderWarningThreshold
                              ? "bg-gradient-to-r from-red-650 to-red-400"
                              : "bg-gradient-to-r from-indigo-600 to-violet-400 shadow-[0_0_8px_rgba(79,70,229,0.3)]"
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {widgetId === "weather" && (
                  <div
                    className={`p-5 rounded-2xl border flex items-center justify-between gap-5 transition-all h-full ${
                      isDay
                        ? "bg-white border-slate-200 shadow-xs"
                        : "bg-slate-900/60 border-slate-800 shadow-md"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <Wind
                          className={`w-4 h-4 ${isDay ? "text-emerald-600" : "text-amber-500"}`}
                        />
                        <span
                          className={`text-[9.5px] font-black uppercase tracking-widest block ${
                            isDay ? "text-emerald-700" : "text-indigo-400"
                          }`}
                        >
                          ACTIVE CAMPUS METRIC • {kioskZipCode}
                        </span>
                      </div>

                      <h3
                        className={`text-xl font-black tracking-tight ${
                          isDay ? "text-slate-900" : "text-white"
                        }`}
                      >
                        {kioskWeatherCity}
                      </h3>

                      <div className="flex items-baseline gap-2 pt-0.5">
                        <span
                          className={`text-2xl font-black font-mono ${
                            isDay ? "text-indigo-950" : "text-indigo-200"
                          }`}
                        >
                          {kioskWeatherTemp}°F
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase font-sans tracking-widest ${
                            isDay ? "text-slate-450" : "text-slate-500"
                          }`}
                        >
                          / Live Airport Stream
                        </span>
                      </div>
                    </div>

                    {/* Climate Status Icon */}
                    <div
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border min-w-[100px] ${
                        isDay
                          ? "bg-slate-50 border-slate-200"
                          : "bg-slate-950/45 border-slate-800/80"
                      }`}
                    >
                      {renderWeatherIllustration(kioskWeatherIcon)}
                      <span
                        className={`text-[10px] font-black uppercase tracking-widest mt-1.5 ${
                          isDay ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        {kioskWeatherIcon}
                      </span>
                    </div>
                  </div>
                )}

                {widgetId === "announcements" && (
                  <div
                    className={`p-5 rounded-2xl border transition-all h-full ${
                      isDay
                        ? "bg-white border-slate-200 shadow-xs"
                        : "bg-slate-900/50 border-slate-800/80 shadow-md"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center justify-between w-full">
                        {isEditingHeadlinesTitle ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              value={tempHeadlinesTitle}
                              onChange={(e) => setTempHeadlinesTitle(e.target.value)}
                              className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded border outline-none ${
                                isDay 
                                  ? "bg-slate-50 text-indigo-900 border-indigo-300"
                                  : "bg-slate-950 text-indigo-300 border-indigo-500/50"
                              } w-full max-w-[190px]`}
                              placeholder="HEADLINES BULLETIN"
                              id="kiosk-headlines-title-input"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveHeadlinesTitle(tempHeadlinesTitle);
                                if (e.key === 'Escape') setIsEditingHeadlinesTitle(false);
                              }}
                              autoFocus
                            />
                            <button
                              id="save-headlines-title-btn"
                              onClick={() => handleSaveHeadlinesTitle(tempHeadlinesTitle)}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-black flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                              title="Save Title"
                            >
                              <Check className="w-2.5 h-2.5" /> Save
                            </button>
                            <button
                              onClick={() => setIsEditingHeadlinesTitle(false)}
                              className={`p-1 rounded cursor-pointer transition-colors shrink-0 ${
                                isDay ? "bg-slate-100 hover:bg-slate-200 text-slate-600" : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                              }`}
                              title="Cancel"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 group/title-edit">
                            <SlidersHorizontal
                              className={`w-4 h-4 ${isDay ? "text-indigo-650" : "text-indigo-400"}`}
                            />
                            <span
                              className={`text-[9.5px] font-black uppercase tracking-widest block ${
                                isDay ? "text-indigo-700" : "text-indigo-400"
                              }`}
                            >
                              {headlinesBulletinTitle} ({kioskAnnouncements.length})
                            </span>
                            <button
                              id="edit-headlines-title-btn"
                              onClick={() => {
                                setTempHeadlinesTitle(headlinesBulletinTitle);
                                setIsEditingHeadlinesTitle(true);
                              }}
                              className={`p-1 rounded cursor-pointer opacity-80 hover:opacity-100 transition-all ${
                                isDay ? "text-slate-400 hover:text-indigo-600 hover:bg-slate-100" : "text-slate-550 hover:text-indigo-400 hover:bg-slate-800/80"
                              }`}
                              title="Edit Headlines Title"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 max-h-[290px] overflow-y-auto pr-1">
                      {kioskAnnouncements.map((ann) => {
                        const stylesMap = {
                          success: isDay
                            ? {
                                bg: "bg-emerald-50 border-emerald-100 text-emerald-950",
                                badge: "bg-emerald-100 text-emerald-800",
                              }
                            : {
                                bg: "bg-emerald-950/25 border-emerald-900/40 text-emerald-100",
                                badge: "bg-emerald-900/40 text-emerald-400",
                              },
                          info: isDay
                            ? {
                                bg: "bg-indigo-50 border-indigo-150 text-indigo-950",
                                badge: "bg-indigo-100 text-indigo-800",
                              }
                            : {
                                bg: "bg-indigo-950/20 border-indigo-900/40 text-indigo-100",
                                badge: "bg-indigo-900/40 text-indigo-400",
                              },
                          warning: isDay
                            ? {
                                bg: "bg-amber-50 border-amber-200 text-amber-950",
                                badge: "bg-amber-100 text-amber-900",
                              }
                            : {
                                bg: "bg-amber-950/20 border-amber-900/40 text-amber-100",
                                badge: "bg-amber-900/40 text-amber-400",
                              },
                          alert: isDay
                            ? {
                                bg: "bg-red-50 border-red-200 text-red-950",
                                badge: "bg-red-100 text-red-900",
                              }
                            : {
                                bg: "bg-red-950/20 border-red-900/40 text-red-100",
                                badge: "bg-red-900/40 text-red-400",
                              },
                        };
                        const style = stylesMap[ann.type] || stylesMap.info;
                        return (
                          <div
                            key={ann.id}
                            className={`p-3.5 rounded-xl border transition-all ${style.bg}`}
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                              <h4 className="text-xs font-black tracking-tight text-slate-800 dark:text-slate-100">
                                {ann.title}
                              </h4>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase rounded ${style.badge}`}
                                >
                                  {ann.type}
                                </span>
                                <span className="text-[9.5px] opacity-75">
                                  {ann.timestamp}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs leading-relaxed opacity-90 text-slate-700 dark:text-slate-350">
                              {ann.content}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {widgetId === "timetable" && (
                  <div
                    className={`p-5 rounded-2xl border flex flex-col justify-between h-full ${
                      isDay
                        ? "bg-white border-slate-200 shadow-xs"
                        : "bg-slate-900/50 border-slate-800 shadow-md"
                    }`}
                  >
                    <div className="space-y-1 mb-4">
                      <span
                        className={`text-[9.5px] font-black uppercase tracking-widest block ${
                          isDay ? "text-indigo-750" : "text-indigo-400"
                        }`}
                      >
                        DAILY SEQUENCE TELEVISION
                      </span>
                      <h3
                        className={`text-lg font-black uppercase font-sans ${isDay ? "text-slate-900" : "text-white"}`}
                      >
                        Active Timetable Board
                      </h3>
                      <p
                        className={`text-[11px] ${isDay ? "text-slate-500" : "text-slate-400"}`}
                      >
                        Highlighted rows respond in real-time to your custom
                        schedule configurations.
                      </p>
                    </div>

                    {/* TIMETABLE ROW LIST */}
                    <div className="my-2 space-y-2 max-h-[380px] overflow-y-auto pr-1">
                      {items.length === 0 ? (
                        <div className="text-center py-10 font-semibold italic text-slate-500 text-xs">
                          No scheduled segments defined.
                        </div>
                      ) : (
                        items.map((item, idx) => {
                          const bounds = scheduleBounds[idx];
                          const isActive = idx === activeIdx;
                          const isPassed = idx < activeIdx;

                          const itemRangeStr = bounds
                            ? `${formatSecondsToHHMM(bounds.start, kioskIs24Hour)} - ${formatSecondsToHHMM(bounds.end, kioskIs24Hour)}`
                            : "--:--";

                          return (
                            <div
                              id={`kiosk-board-row-${item.id}`}
                              key={`kiosk-board-${item.id}`}
                              className={`p-3 rounded-xl border transition-all duration-300 relative overflow-hidden flex items-center justify-between gap-3 ${
                                isActive
                                  ? isDay
                                    ? "bg-indigo-50 border-indigo-400/80 shadow-xs ring-1 ring-indigo-300/40"
                                    : "bg-indigo-650/15 border-indigo-500/80 shadow-[0_0_20px_rgba(79,70,229,0.3)] ring-1 ring-indigo-500/60"
                                  : isPassed
                                    ? isDay
                                      ? "bg-slate-50 border-transparent opacity-65"
                                      : "bg-slate-955 border-transparent opacity-40"
                                    : isDay
                                      ? "bg-white border-slate-150 hover:border-slate-300"
                                      : "bg-slate-950/20 border-slate-850 hover:border-slate-800"
                              }`}
                            >
                              {/* Accent strip on left of Active Period */}
                              {isActive && (
                                <div className="absolute top-0 bottom-0 left-0 w-1 bg-gradient-to-b from-indigo-500 to-indigo-700" />
                              )}

                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`text-xs font-black truncate ${
                                      isActive
                                        ? "text-indigo-650 font-black"
                                        : isDay
                                          ? "text-slate-800"
                                          : "text-slate-200"
                                    }`}
                                  >
                                    {item.type === "period"
                                      ? item.name
                                      : item.name || "Passing Interval"}
                                  </span>
                                  {item.type === "period" &&
                                    (item as Period).subTimers.length > 0 && (
                                      <span
                                        className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded border ${
                                          isDay
                                            ? "bg-slate-50 text-slate-500 border-slate-150"
                                            : "bg-slate-800 text-slate-400 border-slate-700"
                                        }`}
                                      >
                                        {(item as Period).subTimers.length} tasks
                                      </span>
                                    )}
                                </div>

                                <span
                                  className={`font-mono text-[10px] block font-bold ${
                                    isDay ? "text-slate-500" : "text-slate-450"
                                  }`}
                                >
                                  {itemRangeStr}
                                </span>
                              </div>

                              <div className="shrink-0 text-right">
                                {isActive ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-500/20 text-indigo-650 border border-indigo-400/30 text-[9px] font-black rounded uppercase animate-pulse">
                                    Live Period
                                  </span>
                                ) : isPassed ? (
                                  <span className="inline-flex items-center gap-1.5 text-[9px] font-black text-slate-400 uppercase">
                                    Done
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-500 uppercase">
                                    Pending
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Daily Progress Status strip */}
                    <div
                      className={`p-3 mt-4 rounded-xl border text-[10.5px] font-bold flex items-center justify-between text-center md:text-left ${
                        isDay
                          ? "bg-slate-50 border-slate-150 text-slate-650"
                          : "bg-slate-950/60 border-slate-850/80 text-slate-400"
                      }`}
                    >
                      <span>Schedule Ring Index:</span>
                      <strong
                        className={
                          isDay ? "text-indigo-950 font-black" : "text-white"
                        }
                      >
                        {activeIdx === -1
                          ? "OUTSIDE OF ACTIVE TIMES"
                          : `SEQUENCE BOUNDS ${activeIdx + 1} OF ${items.length}`}
                      </strong>
                    </div>
                  </div>
                )}

                {widgetId === "custom" && (
                  <div
                    className={`p-5 rounded-2xl border transition-all h-full ${
                      isDay ? "bg-white border-slate-200" : "bg-slate-900/50 border-slate-800/80 shadow-md"
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between w-full">
                        {isEditingAnnouncementsTitle ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              value={tempAnnouncementsTitle}
                              onChange={(e) => setTempAnnouncementsTitle(e.target.value)}
                              className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded border outline-none ${
                                isDay 
                                  ? "bg-slate-50 text-indigo-900 border-indigo-300"
                                  : "bg-slate-950 text-indigo-300 border-indigo-500/50"
                              } w-full max-w-[200px]`}
                              placeholder="SCHOOL ANNOUNCEMENTS BULLETIN"
                              id="kiosk-announcements-title-input"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveSchoolAnnouncementsTitle(tempAnnouncementsTitle);
                                if (e.key === 'Escape') setIsEditingAnnouncementsTitle(false);
                              }}
                              autoFocus
                            />
                            <button
                              id="save-announcements-title-btn"
                              onClick={() => handleSaveSchoolAnnouncementsTitle(tempAnnouncementsTitle)}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-black flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                              title="Save Title"
                            >
                              <Check className="w-2.5 h-2.5" /> Save
                            </button>
                            <button
                              onClick={() => setIsEditingAnnouncementsTitle(false)}
                              className={`p-1 rounded cursor-pointer transition-colors shrink-0 ${
                                isDay ? "bg-slate-100 hover:bg-slate-200 text-slate-600" : "bg-slate-800 hover:bg-slate-700 text-slate-300"
                              }`}
                              title="Cancel"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 group/title-edit w-full">
                            <span
                              className={`text-[9.5px] font-black uppercase tracking-widest block ${
                                isDay ? "text-indigo-750" : "text-indigo-400"
                              }`}
                            >
                              {schoolAnnouncementsBulletinTitle} ({kioskCustomWidgets.length})
                            </span>
                            <button
                              id="edit-announcements-title-btn"
                              onClick={() => {
                                setTempAnnouncementsTitle(schoolAnnouncementsBulletinTitle);
                                setIsEditingAnnouncementsTitle(true);
                              }}
                              className={`p-1 rounded cursor-pointer opacity-80 hover:opacity-100 transition-all ${
                                isDay ? "text-slate-400 hover:text-indigo-600 hover:bg-slate-100" : "text-slate-550 hover:text-indigo-400 hover:bg-slate-800/80"
                              }`}
                              title="Edit Announcements Title"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {kioskCustomWidgets.map((cw) => {
                          const icons = [
                            <ShieldCheck className="w-4 h-4" />,
                            <Sparkles className="w-4 h-4" />,
                            <BookOpen className="w-4 h-4" />,
                            <Terminal className="w-4 h-4" />,
                            <Award className="w-4 h-4" />,
                          ];
                          const iconElement =
                            icons[cw.iconIndex] ?? <Sparkles className="w-4 h-4" />;

                          return (
                            <div
                              key={cw.id}
                              className={`p-4 rounded-2xl border transition-all ${
                                cw.colSpan === 2 ? "sm:col-span-2" : "sm:col-span-1"
                              } ${
                                isDay
                                  ? "bg-white border-slate-200 text-slate-800 shadow-xs"
                                  : "bg-slate-900/40 border-slate-800/80 text-slate-100 shadow-sm"
                              }`}
                            >
                              <div className="flex items-center gap-2.5 mb-2 border-b pb-2 border-slate-105 border-transparent">
                                <div
                                  style={{ backgroundColor: cw.bgColor }}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
                                >
                                  {iconElement}
                                </div>
                                <h4
                                  className={`text-xs font-black tracking-tight ${
                                    isDay ? "text-slate-900" : "text-white"
                                  }`}
                                >
                                  {cw.title}
                                </h4>
                              </div>

                              <p
                                className={`text-xs leading-relaxed ${
                                  isDay ? "text-slate-600" : "text-slate-300"
                                }`}
                              >
                                {cw.content}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}
      </div>
    );
  }

  // Priority Fullscreen Elements
  const prioritisedCurrentPeriod = currentPeriod
    ? currentPeriod.name
    : currentTransition
      ? "Passing Transition"
      : "No Active Session";

  const prioritisedCurrentActivity = currentPeriod
    ? (activeSubTimer?.name || "Transition Gap")
    : currentTransition
      ? (currentTransition.name || "Passing Gap")
      : "No Scheduled Sessions Active";

  const prioritisedCurrentTimer = currentPeriod
    ? formatTimeSeconds(subTimerRemainingSeconds)
    : currentTransition
      ? formatTimeSeconds(periodRemainingSeconds)
      : "--:--";

  const prioritisedNextActivity = currentPeriod
    ? (currentPeriod.subTimers[activeSubTimerIdx + 1]?.name || nextItemName || "End of Schedule")
    : currentTransition
      ? (nextItemName || "End of Schedule")
      : (nextItemName || "End of Schedule");

  return (
    <div className="space-y-6">
      <div 
        id="active-session-bell-card" 
        onMouseMove={handleFullscreenInteraction}
        onTouchStart={handleFullscreenInteraction}
        onClick={handleFullscreenInteraction}
        className={`bg-white rounded-3xl shadow-sm border border-slate-200 p-6 md:p-8 relative overflow-hidden transition-all duration-300 ${
          isFullscreen 
            ? "w-full h-full min-h-screen bg-white text-slate-900 p-6 md:p-12 flex flex-col justify-center select-none" 
            : ""
        } ${
          isGlitched ? "overflow-hidden mosh-container-glitched" : ""
        } ${
          isGlitched && glitchEffects.includes("flicker") ? "mosh-flicker-glitched" : ""
        } ${
          isGlitched && glitchEffects.includes("scanlines") ? "mosh-overlay-scanlines" : ""
        } ${
          isGlitched && glitchEffects.includes("noise") ? "mosh-noise-overlay" : ""
        }`}
        style={isFullscreen ? {
          border: '6px solid transparent',
          backgroundImage: 'linear-gradient(#ffffff, #ffffff), linear-gradient(to right, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #6366f1, #a855f7)',
          backgroundOrigin: 'border-box',
          backgroundClip: 'padding-box, border-box',
        } : undefined}
      >
        {/* Floating Top Right Controls inside Full Screen */}
        {isFullscreen && (
          <div className="absolute top-6 right-6 flex items-center gap-2.5 z-[99] font-sans">
            {/* Scale badge/button with light blue capsule design */}
            <button
              type="button"
              onClick={() => {
                const scales = [100, 120, 140, 160, 180, 200, 220, 240, 260] as const;
                const nextIndex = (scales.indexOf(circularTimerScale as any) + 1) % scales.length;
                setCircularTimerScale(scales[nextIndex]);
              }}
              className="px-3.5 py-1.5 bg-blue-50/90 text-blue-600 border border-blue-200 text-xs font-black rounded-full cursor-pointer hover:bg-blue-100 transition-all shadow-3xs hover:shadow-2xs"
            >
              <span className="font-sans font-bold">{circularTimerScale}%</span>
            </button>

            {/* Crossed-eye focus mode toggle with light pink circular design */}
            <button
              type="button"
              onClick={handleToggleDeclutter}
              className={`p-2.5 rounded-full border cursor-pointer transition-all shadow-3xs hover:shadow-2xs flex items-center justify-center ${
                isDecluttered
                  ? "bg-rose-50 border-rose-200 text-[#EF103B] hover:bg-rose-100"
                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
              title={isDecluttered ? "Standard Mode" : "Focus Mode"}
            >
              {isDecluttered ? (
                <EyeOff className="w-4 h-4 shrink-0" />
              ) : (
                <Eye className="w-4 h-4 shrink-0" />
              )}
            </button>

            {/* Exit fullscreen button with light pink circular design */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-2.5 bg-rose-50 border border-rose-200 text-[#EF103B] hover:bg-rose-100 rounded-full cursor-pointer shadow-3xs hover:shadow-2xs flex items-center justify-center transition-all"
              title="Exit Full Screen"
            >
              <Minimize2 className="w-4 h-4 shrink-0" />
            </button>
          </div>
        )}

        {/* Fullscreen View Contents */}
        {isFullscreen && isDecluttered && (
          /* Focus Mode (Declutter UI) - Centered Clock and segment bar exactly like Focus Mode Screenshot */
          <div className="w-full flex-1 flex flex-col justify-center items-center font-sans">
            <div className="flex flex-col items-center justify-center max-w-lg w-full animate-in fade-in duration-300">
              {/* Massive Donut Clock */}
              <div 
                style={{
                  transform: `scale(${circularTimerScale / 100})`,
                  transformOrigin: "center center",
                  transition: "all 0.12s cubic-bezier(0.16, 1, 0.3, 1)"
                }}
                className="relative w-full aspect-square flex items-center justify-center max-w-[340px] md:max-w-[420px] mb-12"
              >
                {renderPieChart()}

                {/* Central Text Panel over the Donut Inner hole - ONLY SHOWS COUNTDOWN DIGITS */}
                <div className="absolute top-[26%] left-[26%] w-[48%] h-[48%] rounded-full flex items-center justify-center text-center select-none pointer-events-none">
                  <span className="font-mono text-5xl md:text-7xl font-extrabold text-[#111827] tracking-tighter tabular-nums select-all">
                    {currentPeriod
                      ? formatTimeSeconds(subTimerRemainingSeconds)
                      : currentTransition
                        ? formatTimeSeconds(periodRemainingSeconds)
                        : "00:00"}
                  </span>
                </div>
              </div>

              {/* Countdown Timeline Section Below the Donut as seen in Screenshot */}
              <div className="w-full max-w-2xl font-sans mt-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-3 pl-1 text-left">
                  PERIOD SECTION COUNTDOWN TIMELINE
                </span>

                {currentPeriod && activeSubTimer ? (
                  (() => {
                    const subTheme = resolveSubTimerColors(
                      activeSubTimer.color,
                      activeSubTimer.textColor,
                    );
                    return (
                      <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-5 py-4 flex items-center justify-between w-full shadow-2xs">
                        <div className="flex items-center gap-3">
                          <span 
                            style={{ backgroundColor: subTheme.fill }}
                            className="w-2.5 h-2.5 rounded-full shrink-0" 
                          />
                          <span className="font-extrabold text-[#10b981] text-base md:text-lg">
                            {activeSubTimer.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-bold text-slate-500">
                            {activeSubTimer.duration} min
                          </span>
                          <span className="text-[10px] leading-none font-bold text-white bg-slate-900 px-2.5 py-1.5 rounded-md uppercase tracking-wider">
                            ACTIVE
                          </span>
                        </div>
                      </div>
                    );
                  })()
                ) : currentTransition ? (
                  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-5 py-4 flex items-center justify-between w-full shadow-2xs">
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                      <span className="font-extrabold text-[#B45309] text-base md:text-lg">
                        {currentTransition.name || "Passing Time"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-slate-500">
                        {currentTransition.duration} min
                      </span>
                      <span className="text-[10px] leading-none font-bold text-white bg-amber-855 px-2.5 py-1.5 rounded-md uppercase tracking-wider">
                        ACTIVE
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl px-5 py-4 flex items-center justify-center w-full">
                    <span className="text-sm font-medium text-slate-400">
                      No Active Period or Transition
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isFullscreen && !isDecluttered && (
          /* Standard Mode - Full Grid split columns card body with no surrounding header wrapper as seen in Standard Mode Screenshot */
          <div className="w-full flex-1 flex flex-col justify-center animate-in fade-in duration-300">
            {getActiveViewBody()}
          </div>
        )}

        {/* Animated dynamic rainbow outline and floating badge for period start/end alarm */}
        {showRainbowFlash && (
          <div className="absolute inset-0 border-[6px] border-transparent rounded-3xl pointer-events-none z-50 animate-[pulse_1.5s_infinite]" style={{
            backgroundImage: 'linear-gradient(#ffffff, #ffffff), linear-gradient(to right, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #6366f1, #a855f7)',
            backgroundOrigin: 'border-box',
            backgroundClip: 'padding-box, border-box',
          }} />
        )}
        {showRainbowFlash && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-blue-500 to-purple-500 text-white font-bold text-xs px-4 py-1.5 rounded-full shadow-lg z-50 flex items-center gap-2 animate-bounce">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            <span>PERIOD TRANSITION IN PROGRESS</span>
          </div>
        )}

        {/* Unified Combined Header: Brand Identity, App Actions, Real Local Time, and Kiosk Utilities */}
        {!isFullscreen && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 md:p-8 space-y-6 mb-8 relative z-[85] max-w-7xl mx-auto flex flex-col font-sans">
          
          {/* ROW 1: Brand Identifier & Focus Mode Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              {/* Logo Emblem Layout */}
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center border border-slate-200 bg-[#F8FAFC] shadow-2xs overflow-hidden shrink-0">
                {customLogo ? (
                  customLogo.dataUrl ? (
                    <img
                      src={customLogo.dataUrl}
                      alt="Tee BB Logo"
                      className="w-full h-full object-cover bg-white"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-indigo-950 border border-indigo-900 text-indigo-300 flex flex-col items-center justify-center text-[9px] font-black shrink-0">
                      {customLogo.fileType === "application/pdf" ? "PDF" : "HEIC"}
                    </div>
                  )
                ) : (
                  <div className="w-full h-full bg-indigo-600 text-white flex items-center justify-center font-bold">
                    <Bell className="w-6 h-6" />
                  </div>
                )}
              </div>

              {/* Title Block with custom pencil updates */}
              {isEditingBrand ? (
                <div className="flex flex-col gap-1.5 min-w-[240px] md:min-w-[325px]">
                  <input
                    type="text"
                    value={tempBrandTitle}
                    onChange={(e) => setTempBrandTitle(e.target.value)}
                    className="px-3 py-1 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs font-bold text-slate-900 outline-none w-full font-sans"
                    placeholder="Tee BB (Tee Broadcast Board)"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }
                      if (e.key === "Escape") {
                        setIsEditingBrand(false);
                      }
                    }}
                    autoFocus
                  />
                  <input
                    type="text"
                    value={tempBrandSubtitle}
                    onChange={(e) => setTempBrandSubtitle(e.target.value)}
                    className="px-3 py-1 bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl text-[10px] font-medium text-slate-600 outline-none w-full font-sans"
                    placeholder="Pristine physical segment tracking & countdown maps"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }
                      if (e.key === "Escape") {
                        setIsEditingBrand(false);
                      }
                    }}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const newTitle = tempBrandTitle.trim() || `Tee ${currentActiveWorkspace}`;
                        setBrandTitle(newTitle);
                        setBrandSubtitle(tempBrandSubtitle.trim() || "Pristine physical segment tracking & countdown maps");
                        setIsEditingBrand(false);
                      }}
                      className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setIsEditingBrand(false)}
                      className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-0.5 group">
                  <h1 className="text-xl md:text-2xl font-black font-sans tracking-tight text-slate-900 flex items-center gap-2 select-none uppercase">
                    <span className={isGlitched && glitchEffects.includes("chromatic") ? "mosh-text-glitched" : ""}>
                      {brandTitle.startsWith("Tee ") ? `Tee ${currentActiveWorkspace}` : brandTitle}
                    </span>
                    <button
                      onClick={() => {
                        setTempBrandTitle(brandTitle.startsWith("Tee ") ? `Tee ${currentActiveWorkspace}` : brandTitle);
                        setTempBrandSubtitle(brandSubtitle);
                        setIsEditingBrand(true);
                      }}
                      className="p-1 rounded bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-indigo-655 transition-colors cursor-pointer"
                      title="Edit Brand Title and Description"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </h1>
                  <p className="text-xs text-slate-400 font-medium select-none">
                    {brandSubtitle}
                  </p>
                </div>
              )}
            </div>

          </div>

          {/* ROW 2: Perfect Horizontally Aligned Buttons Toolbar directly reproducing the screenshots */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 w-full select-none">
            <div className="flex flex-wrap items-center gap-2.5">
              
              {/* 1. Mosh/Glitch Trigger (Bolt) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => setIsGlitched?.(!isGlitched)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer shadow-3xs flex items-center justify-center ${
                    isGlitched
                      ? "bg-[#EF103B]/10 border-rose-350 text-[#EF103B] font-black"
                      : "bg-white hover:bg-slate-50 text-slate-550 border-slate-205 hover:text-slate-800"
                  }`}
                >
                  <Zap className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Glitch
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 2. Random Glitch Effects (Sparkles) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => {
                    if (!isGlitched) {
                      setIsGlitched?.(true);
                    }
                    onRandomGlitch?.();
                  }}
                  className="p-3 bg-[#FFF1F2] border border-[#FECDD3] hover:bg-[#FFE4E6] text-[#E11D48] rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Sparkle Mode
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 3. Theme Day/Night segment switcher */}
              <div className="relative group flex items-center justify-center shrink-0">
                <div className="p-1 rounded-[1.25rem] bg-[#F1F5F9] border border-slate-200/50 flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setKioskThemeMode("day")}
                    className={`px-4.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                      isDay
                        ? "bg-white text-slate-900 shadow-sm font-extrabold"
                        : "text-slate-550 hover:text-slate-850"
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>Day</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setKioskThemeMode("night")}
                    className={`px-4.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                      !isDay
                        ? "bg-white text-slate-900 shadow-sm font-extrabold"
                        : "text-slate-550 hover:text-slate-850"
                    }`}
                  >
                    <Moon className="w-4 h-4 text-violet-500" />
                    <span>Night</span>
                  </button>
                </div>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Day Night
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 4. Single Combined Square Eye Button (Eye/EyeOff) - Red when OFF, Green when ON */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={handleToggleDeclutter}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer shadow-3xs flex items-center justify-center ${
                    isDecluttered
                      ? "bg-emerald-50 hover:bg-emerald-100/90 border-emerald-250 text-emerald-600 shadow-inner"
                      : "bg-red-50 hover:bg-red-100/90 border-red-200 text-red-600"
                  }`}
                  title={isDecluttered ? "Standard Mode" : "Focus Mode"}
                >
                  {isDecluttered ? (
                    <Eye className="w-4 h-4 shrink-0 transition-transform duration-200 hover:scale-110" />
                  ) : (
                    <EyeOff className="w-4 h-4 shrink-0 transition-transform duration-200 hover:scale-110" />
                  )}
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-101 flex flex-col items-center z-[120] transition-all duration-150 ease-out font-sans">
                  <div className={`text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase whitespace-nowrap leading-none font-sans border shadow-md ${
                    isDecluttered
                      ? "bg-emerald-100 border-emerald-250 text-emerald-800"
                      : "bg-red-100 border-red-200 text-red-700"
                  }`}>
                    {isDecluttered ? "Focus Mode: ON" : "Focus Mode: OFF"}
                  </div>
                  <div className={`w-1.5 h-1.5 border-r border-b rotate-45 -mt-[4px] ${
                    isDecluttered
                      ? "bg-emerald-100 border-emerald-250"
                      : "bg-red-100 border-red-200"
                  }`} />
                </div>
              </div>

              {/* 5. Display Scale Segment Switcher as an elegant cycle button */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const scales = [100, 120, 140, 160] as const;
                    const nextIndex = (scales.indexOf(circularTimerScale) + 1) % scales.length;
                    setCircularTimerScale(scales[nextIndex]);
                  }}
                  className="px-4.5 py-3.5 bg-[#EFF6FF] border border-[#BFDBFE] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[10px] font-extrabold uppercase tracking-widest rounded-2xl transition-all cursor-pointer shadow-3xs text-center flex items-center gap-1.5"
                >
                  <span className="text-slate-550 font-bold">DISPLAY SCALE:</span>
                  <span className="font-extrabold text-blue-800">{circularTimerScale}%</span>
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Display Scale
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 6. Advanced Drawer Trigger Button (Sliders) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={() => setShowAdvancedKioskControls(!showAdvancedKioskControls)}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-center cursor-pointer shadow-3xs ${
                    showAdvancedKioskControls
                      ? "bg-[#EF103B]/10 border-[#EF103B]/30 text-[#EF103B] shadow-inner"
                      : "bg-[#FFF1F2] border-[#FECDD3] hover:bg-[#FFE4E6] text-[#E11D48]"
                  }`}
                >
                  <Sliders className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Settings
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 7. Share Action Button (Share2) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={onShareSchedule}
                  className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-550 border border-slate-205 rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Share2 className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Share
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>

              {/* 8. Fullscreen Presentation Button (Maximize2) */}
              <div className="relative group flex items-center justify-center shrink-0">
                <button
                  onClick={handleToggleFullscreen}
                  className="p-3 bg-white border border-slate-205 hover:bg-rose-50/40 text-[#EF103B] hover:text-[#D90B32] rounded-2xl cursor-pointer shadow-3xs flex items-center justify-center transition-all"
                >
                  <Maximize2 className="w-4 h-4 shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Full Screen
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>
            </div>

            {/* Right Side Groups: Premium Workspace Dropdown Capsule & System Time Box aligned on the identical baseline */}
            <div className="flex flex-wrap items-center gap-3 ml-auto sm:ml-0">
              
              {/* 9. Premium red workspace selector button with neobrutalist drop shadow as shown in screenshot */}
              <div className="relative group font-sans shrink-0">
                <button
                  type="button"
                  id="andromeda-workspace-dropdown-btn-unified"
                  onClick={() => setActiveDropdown(activeDropdown === 'workspace' ? null : 'workspace')}
                  className="relative px-5 py-3.5 bg-[#EF103B] hover:bg-[#D90B32] border-2 border-slate-900 rounded-[2.25rem] text-xs font-black text-white flex items-center justify-between gap-3.5 cursor-pointer transition-all hover:-translate-y-0.5 active:translate-y-0.5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] select-none"
                >
                  <span className="flex items-center gap-2 leading-none whitespace-nowrap">
                    <span className="w-2 h-2 rounded-full bg-emerald-450 shrink-0 shadow-xs animate-pulse" />
                    Workspace: {currentActiveWorkspace}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-white shrink-0" />
                </button>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Workspace
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>

                <AnimatePresence>
                  {activeDropdown === 'workspace' && (
                    <motion.div
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                      className="absolute right-0 mt-3 w-64 rounded-2xl bg-slate-950 border-2 border-slate-800 text-left z-[110] overflow-hidden shadow-2xl p-2 select-none text-white font-sans text-xs"
                    >
                      <div className="px-2 py-1 text-[8.5px] uppercase font-black tracking-widest text-[#FF8DA1] border-b border-slate-800 mb-1.5 font-sans">
                        Select Environment
                      </div>
                      
                      {([
                        { name: 'Timeline', desc: 'Build and manage the schedule' },
                        { name: 'Presentation', desc: 'Display and interact with the board' },
                        { name: 'Mosh', desc: 'Optional visual effect layer' }
                      ] as const).map(({ name, desc }) => (
                        <button
                          key={`workspace-opt-${name}`}
                          type="button"
                          onClick={() => {
                            handleChangeWorkspace(name);
                            setActiveDropdown(null);
                          }}
                          className={`w-full text-left px-2.5 py-2.5 rounded-lg text-xs font-bold transition-all flex flex-col gap-0.5 cursor-pointer ${
                            currentActiveWorkspace === name ? 'bg-[#EF103B] text-white font-black' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span>{name}</span>
                            {currentActiveWorkspace === name && <span className="text-[10px]">✓</span>}
                          </div>
                          <span className={`text-[9px] font-normal leading-tight ${currentActiveWorkspace === name ? 'text-rose-100' : 'text-slate-400'}`}>
                            {desc}
                          </span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 10. Monospace Kiosk Clock Box in line as seen in screenshot */}
              <div className="px-4.5 py-3.5 bg-[#F8FAFC] border border-slate-200 rounded-[1.5rem] flex items-center justify-center min-w-[140px] shadow-3xs select-none shrink-0 h-[48px] relative group">
                <span className="font-mono text-base font-bold text-slate-800 tracking-tight whitespace-nowrap">
                  {currentTimeStr}
                </span>
                {/* Custom Tooltip */}
                <div className="absolute bottom-full mb-3.5 left-1/2 -translate-x-1/2 opacity-0 scale-90 pointer-events-none group-hover:opacity-100 group-hover:scale-100 flex flex-col items-center z-[120] transition-all duration-150 ease-out">
                  <div className="bg-[#FFDCE2] border border-[#FF8DA1] text-[#FF0934] text-[10px] font-black tracking-widest px-3 py-1.5 rounded-xl uppercase shadow-[0_4px_12px_rgba(255,9,52,0.12)] whitespace-nowrap leading-none">
                    Day and Time
                  </div>
                  <div className="w-1.5 h-1.5 bg-[#FFDCE2] border-r border-b border-[#FF8DA1] rotate-45 -mt-[4px]" />
                </div>
              </div>
            </div>
          </div>

          {/* ROW 4 (Collapsible Options Tray): Advanced Utilities Drawer (Automation, Stopwatch etc.) */}
          {showAdvancedKioskControls && (
            <div className="p-5 bg-slate-50 border border-slate-200/70 rounded-2xl flex flex-wrap gap-6 items-stretch w-full animate-in slide-in-from-top-2 duration-200">
              
              {/* Automation Status */}
              <div className="flex flex-col gap-2 justify-between min-w-[200px]">
                <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 font-sans select-none">
                  AUTOMATION SETTINGS
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  {!isScheduleRunning ? (
                    <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-805 border border-amber-200 px-2.5 py-1.5 rounded-lg text-[10px] font-bold animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      <span>Scheduler Paused</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-250 px-2.5 py-1.5 rounded-lg text-[10px] font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Scheduler Running</span>
                    </span>
                  )}

                  <button
                    onClick={() => {
                      const nextMode = timingMode === "stopwatch" ? "wall-clock" : "stopwatch";
                      setTimingMode(nextMode);
                      try { localStorage.setItem("bell_schedule_timing_mode", nextMode); } catch {}
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all border shrink-0 cursor-pointer ${
                      timingMode === "stopwatch"
                        ? "bg-indigo-600 text-white border-indigo-700"
                        : "bg-white text-slate-705 border-slate-205 hover:bg-slate-50"
                    }`}
                  >
                    Auto Advance: {timingMode === "stopwatch" ? "ON (Stopwatch)" : "OFF (Wall-clock)"}
                  </button>
                </div>
              </div>

              {/* Stopwatch Timing Controls */}
              {timingMode === "stopwatch" && (
                <div className="flex flex-col gap-2 justify-between border-l border-slate-200/80 pl-6">
                  <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 font-sans select-none">
                    SEQUENCE TIMELINE CONTROLS
                  </span>
                  <div className="flex items-center gap-1.5 bg-white border border-slate-205 rounded-lg p-1 shadow-3xs">
                    <button
                      onClick={() => setStopwatchIsPlaying(!stopwatchIsPlaying)}
                      className={`p-1.5 rounded-md transition-all cursor-pointer ${
                        stopwatchIsPlaying ? "text-amber-500 hover:bg-amber-50" : "text-emerald-500 hover:bg-emerald-50"
                      }`}
                      title={stopwatchIsPlaying ? "Pause Stopwatch Sequence" : "Start Stopwatch Sequence"}
                    >
                      {stopwatchIsPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    </button>
                    <div className="w-px h-4.5 bg-slate-200" />
                    <button
                      onClick={onRegressStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-slate-550 rounded-md transition-all cursor-pointer"
                      title="Step back to previous segment"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      onClick={onAdvanceStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-indigo-600 rounded-md transition-all cursor-pointer"
                      title="Skip forward to next segment"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <div className="w-px h-4.5 bg-slate-200" />
                    <button
                      onClick={onResetStopwatch}
                      className="p-1.5 hover:bg-slate-50 text-slate-405 hover:text-red-500 rounded-md transition-all cursor-pointer"
                      title="Reset stopwatch timeline"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Screen Display mode triggers */}
              <div className="flex flex-col gap-2 justify-between border-l border-slate-200/80 pl-6 min-w-[200px]">
                <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 font-sans select-none">
                  DISPLAY TACTICS
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleToggleFullscreen}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      isFullscreen ? "bg-amber-100 text-amber-800 border-amber-200" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Fullscreen visual countdown
                  </button>
                  <button
                    onClick={handleToggleDeclutter}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      isDecluttered ? "bg-emerald-100 text-emerald-800 border-emerald-250" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    Focus Mode (Declutter UI)
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="flex items-center gap-2 px-3.5 py-1.5 border border-slate-205 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold font-sans rounded-xl cursor-pointer transition-all"
            >
              <ChevronUp className={`w-3.5 h-3.5 transition-transform duration-250 ${isCollapsed ? "rotate-180 text-amber-500" : "text-indigo-500"}`} />
              <span>{isCollapsed ? "Expand View" : "Collapse View"}</span>
            </button>
          </div>
        </div>
        )}

        {/* Display Current State */}
        {!isFullscreen && getActiveViewBody()}
      </div>

      {/* Voice Assistant & Aesthetics Preferences Panel - Side-by-Side Bento with diagnostics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* TTS & Voice Settings */}
        <div className={`bg-white rounded-3xl border border-slate-200 transition-all duration-300 shadow-xs ${isDecluttered ? "p-4 space-y-3" : "p-6 space-y-4"}`}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 font-sans whitespace-nowrap">
              <Volume2 className="w-4 h-4 text-indigo-500" />
              Voice Guide Settings & Alarms
            </h4>

            <div className="flex items-center gap-1.5">
              {/* Visual Declutter toggle button matching Live Bell Scheduler */}
              <button
                id="voice-settings-declutter-toggle-btn"
                onClick={handleToggleDeclutter}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl text-[11px] font-bold transition-all shadow-3xs cursor-pointer active:scale-95 ${
                  isDecluttered
                    ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
                    : "border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800"
                }`}
                title={isDecluttered ? "Switch to Standard View" : "Enable Declutter focus mode"}
              >
                {isDecluttered ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-red-600" />
                )}
                {isDecluttered ? "Standard View" : "Visual Declutter"}
              </button>

              <span className="text-[9px] font-black uppercase tracking-wider bg-indigo-50 border border-indigo-100 text-indigo-600 px-2 py-0.5 rounded-md hidden lg:inline">
                AUTO-CONFIGURED
              </span>
            </div>
          </div>

          {!isDecluttered && (
            <p className="text-xs text-slate-500 leading-relaxed">
              Configure dynamic alerts and speech behaviors. Pitches, speeds, announcements, and chimes adapt **automatically** with each transition segment!
            </p>
          )}

          {/* Quick toggle list for speech, alarms, and visual alerts */}
          <div className={`border border-slate-150 rounded-2xl transition-all duration-300 ${isDecluttered ? "p-3 space-y-2 bg-slate-50/40" : "p-4 space-y-2.5 bg-slate-50/60"}`}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-705 flex items-center gap-1.5 font-sans">
                <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                Speech Synthesis Voice Guides
              </span>
              <button
                _id="pref-toggle-speech"
                onClick={() => setTtsEnabled(!ttsEnabled)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                  ttsEnabled ? "bg-indigo-600" : "bg-slate-250"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                    ttsEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100/80">
              <span className="font-bold text-slate-705 flex items-center gap-1.5 font-sans">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Transition Audio Alarms & Chimes
              </span>
              <button
                _id="pref-toggle-alarms"
                onClick={() => setAlarmsEnabled(!alarmsEnabled)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                  alarmsEnabled ? "bg-indigo-600" : "bg-slate-250"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                    alarmsEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100/80">
              <span className="font-bold text-slate-705 flex items-center gap-1.5 font-sans">
                <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                Visual Rainbow Transition Alarm
              </span>
              <button
                _id="pref-toggle-rainbow"
                onClick={() => setRainbowAlarmEnabled(!rainbowAlarmEnabled)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                  rainbowAlarmEnabled ? "bg-indigo-600" : "bg-slate-250"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                    rainbowAlarmEnabled ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {isDecluttered && (
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 font-sans">
                <span className="font-bold text-slate-705 flex items-center gap-1.5 text-xs">
                  <Volume2 className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                  Announcer Voice
                </span>
                <select
                  id="tts-voice-selector"
                  value={ttsVoiceURI}
                  onChange={(e) => setTtsVoiceURI(e.target.value)}
                  disabled={!ttsEnabled}
                  className="bg-white hover:bg-slate-50 border border-slate-205 text-slate-705 rounded-xl px-2 py-1 text-[11px] font-semibold outline-hidden focus:ring-1 focus:ring-indigo-500 transition-all text-ellipsis max-w-full sm:max-w-[200px]"
                >
                  <option value="">Default OS Voice</option>
                  {voices.map((voice, idx) => (
                    <option
                      key={`${voice.voiceURI || "voice"}-${voice.lang || ""}-${idx}`}
                      value={voice.voiceURI}
                    >
                      {voice.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!isDecluttered && !ttsEnabled && (
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
              <div className="space-y-0.5">
                <span className="text-[11px] font-bold text-indigo-900 block font-sans">
                  Announcer Voice is Muted
                </span>
                <span className="text-[10px] text-indigo-700 block max-w-sm leading-normal font-sans">
                  Enable the announcer voice to hear dynamic bell schedule updates, task transition details, and custom speech scripts!
                </span>
              </div>
              <button
                id="btn-enable-announcer"
                onClick={() => setTtsEnabled(true)}
                className="w-full sm:w-auto px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap font-sans flex items-center justify-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Turn On Announcer Voice
              </button>
            </div>
          )}

          {!isDecluttered && (
            <div className="space-y-3 pt-1">
              {/* Voice Dropdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-sans">
                    Announcer Voice
                  </label>
                  <select
                    id="tts-voice-selector"
                    value={ttsVoiceURI}
                    onChange={(e) => setTtsVoiceURI(e.target.value)}
                    disabled={!ttsEnabled}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205/60 text-slate-705 rounded-xl px-3 py-2 text-xs font-semibold outline-hidden focus:ring-2 focus:ring-indigo-500/25 transition-all text-ellipsis overflow-hidden disabled:opacity-50 font-sans"
                  >
                    <option value="">Default OS TTS Voice</option>
                    {voices.map((voice, idx) => (
                      <option
                        key={`${voice.voiceURI || "voice"}-${voice.lang || ""}-${idx}`}
                        value={voice.voiceURI}
                      >
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-sans">
                    Trigger Event Range
                  </label>
                  <select
                    id="alarm-trigger-mode-selector"
                    value={alarmTriggerMode}
                    onChange={(e) => setAlarmTriggerMode(e.target.value as 'all' | 'period_only')}
                    className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-205/60 text-slate-750 rounded-xl px-3 py-2 text-xs font-semibold outline-hidden focus:ring-2 focus:ring-indigo-500/25 transition-all text-ellipsis overflow-hidden font-sans"
                  >
                    <option value="all">All Boundaries (Tasks + Period)</option>
                    <option value="period_only">Just End of Period</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Dropdown Mini Spreadsheet for Custom Speeches */}
            {!isDecluttered && (
              <div className="pt-2 border-t border-slate-100 mt-2 font-sans">
                <details className="group border border-slate-200/80 rounded-2xl bg-white overflow-hidden shadow-3xs">
                  <summary className="flex items-center justify-between p-3.5 bg-slate-50/70 hover:bg-slate-50 cursor-pointer list-none select-none font-semibold text-xs text-slate-755 font-sans">
                    <span className="flex items-center gap-1.5 font-bold text-indigo-700">
                      <Settings className="w-3.5 h-3.5 text-indigo-500 animate-[spin_10s_linear_infinite]" />
                      Dropdown Speech Mini Spreadsheet
                    </span>
                    <div className="flex items-center gap-2">
                      {speechScriptsDirty && (
                        <span className="bg-amber-100 text-amber-800 text-[9px] font-black uppercase px-2 py-0.5 rounded-md animate-pulse">
                          Unsaved Draft
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 group-open:rotate-180 transition-transform">
                        ▼
                      </span>
                    </div>
                  </summary>
                <div className="p-3 border-t border-slate-100 space-y-3 bg-white max-h-[350px] overflow-y-auto">
                  <p className="text-[10px] text-slate-500 leading-normal font-sans">
                    Type underneath to customize what the AI voice guide speaks. Leave blank to fallback to automated default announcements.
                  </p>
                  
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/80 text-[10px] font-bold text-slate-500 border-b border-slate-200 font-sans">
                          <th className="px-3 py-1.5 w-1/3">Segment</th>
                          <th className="px-3 py-1.5 w-1/6">Type</th>
                          <th className="px-3 py-1.5 w-1/2">Speech Announcement Script Text</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-sans">
                        {draftItems.map((it, idx) => (
                          <React.Fragment key={it.id || idx}>
                            {/* Main Period/Transition Row */}
                            <tr className="hover:bg-slate-50/50 bg-slate-50/20">
                              <td className="px-3 py-1.5 font-bold text-slate-800 break-words max-w-[120px]">
                                {it.name || (it.type === 'transition' ? 'Passing Gap' : 'Period')}
                              </td>
                              <td className="px-3 py-1.5">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                  it.type === 'period' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-700'
                                }`}>
                                  {it.type}
                                </span>
                              </td>
                              <td className="px-2 py-1">
                                <input
                                  type="text"
                                  placeholder={it.type === 'period' ? "e.g., Chemistry started!" : "e.g., Passing break starts"}
                                  value={it.customSpeech || ''}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDraftItems(prev => prev.map((item, itemIdx) => {
                                      if (itemIdx === idx) {
                                        return { ...item, customSpeech: val };
                                      }
                                      return item;
                                    }));
                                  }}
                                  className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-indigo-500 px-2 py-1 rounded-lg text-xs outline-hidden transition-all text-slate-700 font-medium font-sans"
                                />
                              </td>
                            </tr>

                            {/* Sub-timers within periods */}
                            {it.type === 'period' && (it as Period).subTimers?.map((sub, sIdx) => (
                              <tr key={sub.id || sIdx} className="hover:bg-slate-50/45">
                                <td className="px-3 py-1.5 pl-7 text-slate-600 font-semibold break-words max-w-[120px]">
                                  <span className="text-slate-300 mr-1">└</span> {sub.name}
                                </td>
                                <td className="px-3 py-1.5 text-slate-400 text-[10px] italic">
                                  Sub-timer
                                </td>
                                <td className="px-2 py-1">
                                  <input
                                    type="text"
                                    placeholder={`e.g., Now do ${sub.name}`}
                                    value={sub.customSpeech || ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setDraftItems(prev => prev.map((item, itemIdx) => {
                                        if (itemIdx === idx && item.type === 'period') {
                                          const period = item as Period;
                                          return {
                                            ...period,
                                            subTimers: period.subTimers.map((st, subIdx) => {
                                              if (subIdx === sIdx) {
                                                return { ...st, customSpeech: val };
                                              }
                                              return st;
                                            })
                                          };
                                        }
                                        return item;
                                      }));
                                    }}
                                    className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200 hover:border-slate-300 focus:border-indigo-500 px-2 py-1 rounded-lg text-xs outline-hidden transition-all text-slate-700 font-medium font-sans"
                                  />
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Save button and state indicator bar */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-3 items-center justify-between border-t border-slate-100">
                    <div className="flex flex-col text-left">
                      {speechScriptsDirty ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-amber-600 font-bold font-sans">
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                          Unsaved changes in custom speech draft
                        </div>
                      ) : isSpeechSaved ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-green-600 font-bold font-sans">
                          <CheckCircle2 className="w-4 h-4 text-green-500 animate-bounce" />
                          All custom speech scripts saved successfully!
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400 font-sans">
                          Draft changes persist locally. Save to implement speech scripts.
                        </div>
                      )}
                      {isScheduleRunning && (
                        <span className="text-[9px] text-amber-500 font-medium font-sans block mt-0.5">
                          Live active schedule running
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto self-end">
                      {speechScriptsDirty && (
                        <button
                          type="button"
                          onClick={handleResetSpeechScripts}
                          className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer font-sans active:scale-95"
                        >
                          Discard
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveSpeechScripts}
                        disabled={!speechScriptsDirty}
                        className={`flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer font-sans w-full sm:w-auto ${
                          speechScriptsDirty
                            ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-200/50"
                            : "bg-slate-100 text-slate-400 border border-slate-200/50 cursor-not-allowed shadow-none"
                        }`}
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save Speech Scripts
                      </button>
                    </div>
                  </div>
                </div>
              </details>
            </div>
            )}

            {/* Note stating automatic adjustments */}
            {!isDecluttered && (
              <div className="bg-amber-50/60 border border-amber-200/50 rounded-xl p-2.5 text-[11px] text-amber-800 leading-normal font-medium">
                <strong>Intelligent Automation</strong>: When a new segment starts, the announcement phrased, delivery speech rate, and synthesized tone are computed dynamically so voice segments fit cleanly within physical constraints.
              </div>
            )}
          </div>

        {/* Diagnostics & Testing Panel */}
        <div className={`bg-slate-50 rounded-3xl border border-slate-200 transition-all duration-300 relative overflow-hidden ${
          isDiagnosticsDecluttered ? "p-4 space-y-3" : "p-6 space-y-4"
        }`}>
          <div className="flex items-center justify-between border-b border-slate-200/50 pb-3">
            <h4 className="text-sm font-bold text-slate-700 flex items-center gap-1.5 animate-in fade-in">
              <Sliders className="w-4 h-4 text-indigo-500" />
              Testing & Time Diagnostics
            </h4>
            
            <div className="flex items-center gap-2">
              <button
                id="diagnostics-declutter-toggle"
                onClick={handleToggleDiagnosticsDeclutter}
                title={isDiagnosticsDecluttered ? "Switch to Standard View" : "Enable Declutter focus mode"}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDiagnosticsDecluttered
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800"
                }`}
              >
                {isDiagnosticsDecluttered ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Standard View</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-red-600" />
                    <span>Visual Declutter</span>
                  </>
                )}
              </button>

              <button
                id="preference-diagnostics-toggle"
                onClick={() => setTestingDiagnosticsEnabled(!testingDiagnosticsEnabled)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border flex items-center gap-1 transition-all cursor-pointer ${
                  testingDiagnosticsEnabled
                    ? "bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Settings className={`w-3.5 h-3.5 ${testingDiagnosticsEnabled ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
                {testingDiagnosticsEnabled ? "Suite Active" : "Suite Inactive"}
              </button>
            </div>
          </div>

          {!testingDiagnosticsEnabled ? (
            isDiagnosticsDecluttered ? (
              <div className="text-center py-4 text-xs font-semibold text-slate-400 font-mono tracking-wide animate-in fade-in" id="decluttered-suite-inactive">
                suite is inactive
              </div>
            ) : (
              <div className="space-y-4 py-3 animate-in fade-in">
                <div className="p-4 bg-white/80 rounded-2xl border border-slate-150 text-center space-y-3 shadow-3xs">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="text-xs font-bold text-slate-800 font-sans">Diagnostics Tool Suite is Off</h5>
                    <p className="text-[11px] text-slate-500 leading-relaxed max-w-sm mx-auto font-sans">
                      Enable Diagnostics to simulate wall-clock schedules, slide the clock dial backward/forward to traverse period durations, observe automatic animations, and test transition alarms.
                    </p>
                  </div>
                  <button
                    id="enable-diagnostics-btn"
                    onClick={() => setTestingDiagnosticsEnabled(true)}
                    className="mx-auto px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer flex items-center gap-1.5 font-sans"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    Enable Testing & Diagnostics
                  </button>
                </div>
              </div>
            )
          ) : isDiagnosticsDecluttered ? (
            /* Visual Declutter Mode for Diagnostics Panel */
            <div className="space-y-2.5 text-left animate-in fade-in">
              {/* Toggle Simulate Clock */}
              <div className="flex items-center justify-between bg-white rounded-xl p-2.5 border border-slate-150">
                <span className="text-[10px] uppercase tracking-wider font-bold text-slate-500 font-sans">Virtual Clock</span>
                <button
                  id="toggle-sim-mode-btn"
                  onClick={() => {
                    setIsSimulated(!isSimulated);
                    setSimulatedTimeOffset(0);
                    setTimeSpeed(1);
                  }}
                  className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all cursor-pointer ${
                    isSimulated
                      ? "bg-amber-50 border-amber-200 text-amber-700"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {isSimulated ? "🔵 On" : "⚪ Off"}
                </button>
              </div>

              {/* Simulation Time Speed (Only show when active) */}
              <div className="bg-white rounded-xl p-2.5 border border-slate-150 space-y-1.5">
                <span className="text-[10px] font-bold text-slate-500 block font-sans">Simulation Speed:</span>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 5, 30, 120, 300].map((speedValue) => (
                    <button
                      key={speedValue}
                      onClick={() => setTimeSpeed(speedValue)}
                      className={`py-1 text-[9px] font-bold rounded-md border transition-all cursor-pointer ${
                        timeSpeed === speedValue
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {speedValue}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Current Fast Jump Alarm Block Period (Shortened object) */}
              {(() => {
                const currentPeriodItem = items[activeIdx];
                const bound = scheduleBounds[activeIdx];
                if (!currentPeriodItem || !bound) {
                  return (
                    <div className="text-[10px] text-slate-400 bg-white/70 rounded-xl p-2.5 border border-slate-150 text-center font-mono">
                      No active block
                    </div>
                  );
                }

                const formatHMShort = (secOfDay: number) => {
                  const h = Math.floor(secOfDay / 3600);
                  const m = Math.floor((secOfDay % 3600) / 60);
                  const ampm = h >= 12 ? 'PM' : 'AM';
                  const dispH = h % 12 === 0 ? 12 : h % 12;
                  return `${dispH}:${m.toString().padStart(2, '0')}${ampm}`;
                };

                const rawName = currentPeriodItem.name || "Passing Gap";
                const shortenedName = rawName.length > 15 ? rawName.substring(0, 12) + "..." : rawName;

                return (
                  <div className="bg-white rounded-xl p-2.5 border border-slate-150 space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-500 block font-sans">Active Jump Block:</span>
                    <button
                      onClick={() => {
                        setIsSimulated(true);
                        const real = (() => {
                          const d = new Date();
                          return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                        })();
                        setSimulatedTimeOffset((bound.start + 2) - real);
                      }}
                      className="w-full p-2 bg-indigo-500 hover:bg-indigo-600 border border-indigo-500 text-white rounded-xl text-left border transition-all flex flex-col justify-between h-[46px] cursor-pointer"
                    >
                      <span className="text-[10px] font-extrabold truncate">
                        {shortenedName}
                      </span>
                      <div className="flex items-center justify-between text-[8.5px] font-semibold opacity-90">
                        <span className="font-mono">{formatHMShort(bound.start)}</span>
                        <span>Warp Jump</span>
                      </div>
                    </button>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* Standard Diagnostics & Testing Panel (Full View) */
            <div className="space-y-4 text-left animate-in fade-in">
              {/* Toggle Simulate Clock */}
              <div className="flex items-center justify-between bg-white rounded-2xl p-3 border border-slate-150">
                <div className="space-y-0.5">
                  <h5 className="text-xs font-bold text-slate-700 font-sans">Simulate Virtual Clock</h5>
                  <p className="text-[10px] text-slate-400 font-sans">Overrides local standard system clock</p>
                </div>
                <button
                  id="toggle-sim-mode-btn"
                  onClick={() => {
                    setIsSimulated(!isSimulated);
                    setSimulatedTimeOffset(0);
                    setTimeSpeed(1);
                  }}
                  className={`px-3 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${
                    isSimulated
                      ? "bg-amber-50 border-amber-200 text-amber-700"
                      : "bg-slate-50 border-slate-250 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {isSimulated ? "🔵 Virtual Clock On" : "⚪ Standard Clock Sync"}
                </button>
              </div>

              {isSimulated ? (
                <div className="space-y-3 bg-white rounded-2xl p-4 border border-slate-150">
                  {/* Virtual Dial Slider representing absolute 24-hour day */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-bold text-slate-550">
                      <span className="flex items-center gap-1 font-sans">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Global 24-Hour Dial:
                      </span>
                      <span className="font-mono font-bold text-indigo-600">
                        {Math.floor(currentTimeInSeconds / 3600).toString().padStart(2, "0")}
                        :
                        {Math.floor((currentTimeInSeconds % 3600) / 60).toString().padStart(2, "0")}
                        :
                        {(currentTimeInSeconds % 60).toString().padStart(2, "0")}
                      </span>
                    </div>
                    <input
                      id="diag-time-scrub"
                      type="range"
                      min="0"
                      max="86399"
                      value={currentTimeInSeconds}
                      onChange={(e) => {
                        const targetSeconds = parseInt(e.target.value);
                        const realSeconds = (() => {
                          const d = new Date();
                          return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                        })();
                        setSimulatedTimeOffset(targetSeconds - realSeconds);
                      }}
                      className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                  </div>

                  {/* Speed Multipliers */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 block font-sans text-left">Simulation Time Speed:</span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 5, 30, 120, 300].map((speedValue) => (
                        <button
                          key={speedValue}
                          onClick={() => setTimeSpeed(speedValue)}
                          className={`py-1 text-[10px] font-black rounded-lg border transition-all cursor-pointer ${
                            timeSpeed === speedValue
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {speedValue}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Period Scrubber */}
                  {activeIdx !== -1 && scheduleBounds[activeIdx] && items[activeIdx] ? (() => {
                    const bound = scheduleBounds[activeIdx];
                    const activeItem = items[activeIdx];
                    const itemTotalSecs = bound.end - bound.start;
                    const elapsed = Math.max(0, Math.min(currentTimeInSeconds - bound.start, itemTotalSecs));
                    const pct = itemTotalSecs > 0 ? Math.round((elapsed / itemTotalSecs) * 105 / 105 * 100) : 0; // standard clamp formula

                    const formatHMShort = (secOfDay: number) => {
                      const h = Math.floor(secOfDay / 3600);
                      const m = Math.floor((secOfDay % 3600) / 60);
                      const ampm = h >= 12 ? 'PM' : 'AM';
                      const dispH = h % 12 === 0 ? 12 : h % 12;
                      return `${dispH}:${m.toString().padStart(2, '0')} ${ampm}`;
                    };

                    const handleNudge = (secs: number) => {
                      const targetSeconds = Math.max(0, Math.min(currentTimeInSeconds + secs, 86399));
                      const real = (() => {
                        const d = new Date();
                        return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                      })();
                      setSimulatedTimeOffset(targetSeconds - real);
                    };

                    return (
                      <div className="pt-2.5 border-t border-slate-105/40 space-y-2">
                        <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-bold text-indigo-900">
                            <span className="flex items-center gap-1 font-sans">
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              Active Scrubber: {activeItem.name || (activeItem.type === 'transition' ? 'Passing Gap' : '')}
                            </span>
                            <span className="bg-indigo-100/90 text-[10px] text-indigo-700 px-1.5 py-0.5 rounded-md font-mono">
                              {pct}% complete
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-black text-indigo-500 font-mono">
                            <span>{formatHMShort(bound.start)}</span>
                            <span>{Math.floor(elapsed / 60)}m elapsed / {Math.floor((itemTotalSecs - elapsed) / 60)}m left</span>
                            <span>{formatHMShort(bound.end)}</span>
                          </div>

                          <input
                            type="range"
                            min="0"
                            max={itemTotalSecs}
                            value={elapsed}
                            onChange={(e) => {
                              const dragVal = parseInt(e.target.value);
                              const targetSecs = bound.start + dragVal;
                              const real = (() => {
                                const d = new Date();
                                return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                              })();
                              setSimulatedTimeOffset(targetSecs - real);
                            }}
                            className="w-full h-2 bg-indigo-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                          />

                          {/* Fine nudge controls */}
                          <div className="flex gap-1.5 pt-1">
                            <button
                              onClick={() => handleNudge(-120)}
                              className="flex-1 py-1 bg-white border border-indigo-200/60 hover:bg-slate-50 text-[10px] font-bold text-indigo-700 rounded-lg transition-colors cursor-pointer"
                            >
                              ⏱️ -2m
                            </button>
                            <button
                              onClick={() => handleNudge(-30)}
                              className="flex-1 py-1 bg-white border border-indigo-200/60 hover:bg-slate-50 text-[10px] font-bold text-indigo-700 rounded-lg transition-colors cursor-pointer"
                            >
                              ⏱️ -30s
                            </button>
                            <button
                              onClick={() => handleNudge(30)}
                              className="flex-1 py-1 bg-white border border-indigo-200/60 hover:bg-slate-50 text-[10px] font-bold text-indigo-700 rounded-lg transition-colors cursor-pointer"
                            >
                              ⏱️ +30s
                            </button>
                            <button
                              onClick={() => handleNudge(120)}
                              className="flex-1 py-1 bg-white border border-indigo-200/60 hover:bg-slate-50 text-[10px] font-bold text-indigo-700 rounded-lg transition-colors cursor-pointer"
                            >
                              ⏱️ +2m
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })() : (
                    <div className="bg-slate-50 border border-slate-150 p-3 rounded-2xl text-center">
                      <p className="text-[11px] text-slate-500 font-sans">
                        Select an active schedule block below to enable active duration scrubbing.
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      id="reset-scrub-btn"
                      onClick={() => {
                        setSimulatedTimeOffset(0);
                        setTimeSpeed(1);
                      }}
                      className="w-full text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl py-2 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Settle back to standard local time
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-150 p-4 text-center text-slate-500 text-xs shadow-3xs flex flex-col items-center justify-center space-y-2 py-6">
                  <Play className="w-5 h-5 text-indigo-500 animate-bounce" />
                  <p className="font-bold">Virtual simulation clock is sleeping</p>
                  <p className="text-[10px] text-slate-400 max-w-xs leading-normal">
                    Toggle Virtual Clock on to use custom dials, slide duration scrollbars, and test live audio/visual transition responses!
                  </p>
                  <button
                    onClick={() => {
                      setIsSimulated(true);
                      setSimulatedTimeOffset(0);
                      setTimeSpeed(1);
                    }}
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold rounded-lg text-[11px] transition-all cursor-pointer"
                  >
                    Start Simulated Clock
                  </button>
                </div>
              )}

              {/* Fast Jump Panel */}
              <div className="bg-white rounded-2xl p-4 border border-slate-150 space-y-2">
                <div className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="text-xs font-black text-slate-700 font-sans">Fast Jump Alarms & Blocks:</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal font-sans">
                  Click any block button to immediately warp the simulated clock to that block&apos;s exact start bound. Allows checking audio/visual alerts instantly!
                </p>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {items.map((it, idx) => {
                    const bound = scheduleBounds[idx];
                    if (!bound) return null;

                    const formatHM = (secOfDay: number) => {
                      const h = Math.floor(secOfDay / 3600);
                      const m = Math.floor((secOfDay % 3600) / 60);
                      const ampm = h >= 12 ? 'PM' : 'AM';
                      const dispH = h % 12 === 0 ? 12 : h % 12;
                      return `${dispH}:${m.toString().padStart(2, '0')} ${ampm}`;
                    };

                    const isActive = activeIdx === idx;

                    return (
                      <button
                        key={it.id || idx}
                        onClick={() => {
                          setIsSimulated(true);
                          const real = (() => {
                            const d = new Date();
                            return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                          })();
                          setSimulatedTimeOffset((bound.start + 2) - real);
                        }}
                        className={`p-2 rounded-xl text-left border transition-all flex flex-col justify-between h-[52px] cursor-pointer group hover:scale-[1.01] ${
                          isActive
                            ? "bg-indigo-500 border-indigo-500 text-white shadow-xs animate-[pulse_2s_infinite]"
                            : "bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-[10px] font-black line-clamp-1">
                          {it.name || "Passing Gap"}
                        </span>
                        <div className="flex items-center justify-between text-[9px] font-semibold opacity-85">
                          <span className="font-mono">{formatHM(bound.start)}</span>
                          <span className="group-hover:translate-x-0.5 transition-transform">Warp</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
