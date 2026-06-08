import React, { useRef, useState, useEffect } from "react";
import {
  Paintbrush,
  Eraser,
  Download,
  Upload,
  RotateCw,
  Sparkles,
  Type,
  Maximize,
  Grid,
  Heart,
  Palette,
  CheckCircle2,
  Undo2,
  Trash2,
  FileImage,
  Sun,
  Eye,
  SlidersHorizontal,
} from "lucide-react";
import { KioskCanvasObject } from "./ActiveTimerView";

interface GimpWhiteboardProps {
  obj: KioskCanvasObject;
  objColor: string;
  objFontFamily: string;
  setKioskObjects: React.Dispatch<React.SetStateAction<KioskCanvasObject[]>>;
  setActiveSelectedObjId: (id: string | null) => void;
  activeSelectedObjId?: string | null;
  showAlertNotification?: (msg: string) => void;
}

// Preset stock templates for editing
const STOCK_BACKDRAPS = [
  { name: "Empty White", color: "#FFFFFF", url: "white" },
  { name: "Chalkboard Grid", color: "#1E293B", url: "chalk" },
  { name: "Sunset Horizon", color: "#FEF08A", url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=400&q=80" },
  { name: "Neon Matrix", color: "#0B0F19", url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=400&q=80" },
  { name: "Cute Cat Draft", color: "#F3F4F6", url: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=400&q=80" },
];

export const GimpWhiteboard: React.FC<GimpWhiteboardProps> = ({
  obj,
  objColor,
  objFontFamily,
  setKioskObjects,
  setActiveSelectedObjId,
  activeSelectedObjId = null,
  showAlertNotification,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // GIMP active tools state
  const [tool, setTool] = useState<"pencil" | "paintbrush" | "spray" | "eraser" | "blur" | "bucket" | "line" | "rect" | "circle" | "text">("paintbrush");
  const [brushColor, setBrushColor] = useState<string>("#EF103B");
  const [brushSize, setBrushSize] = useState<number>(8);
  const [brushOpacity, setBrushOpacity] = useState<number>(1);
  const [typedText, setTypedText] = useState<string>("GIMP PAINT");

  // Hover & mouse click/hold active visual indicator
  const [clickActionIndicator, setClickActionIndicator] = useState<{
    x: number;
    y: number;
    text: string;
    emoji: string;
    show: boolean;
  } | null>(null);

  // Smooth transitioning overlay notifier when clicking tools
  const [transitionNotification, setTransitionNotification] = useState<{
    title: string;
    description: string;
    emoji: string;
  } | null>(null);

  const getToolActionName = (tId: string) => {
    switch (tId) {
      case "pencil": return "Solid Pencil Graphite Line";
      case "paintbrush": return "Vivid Fluid Oil Brush Painting Stroke";
      case "spray": return "Atmospheric Spray Mist Dusting Splatter";
      case "eraser": return "Chunky Eraser Clean Swipe";
      case "blur": return "Soft Smudge-Blend Finger Smudge";
      case "bucket": return "Solid Paint Layer Flood Fill";
      case "line": return "Clean Straight-vector Angle Line";
      case "rect": return "Crisp Rigid Geometry Rectangle Boundary";
      case "circle": return "Perfect Symmetric Circular Ellipse Boundary";
      case "text": return "Custom Foil-Stamp Typography Label";
      default: return "Custom Visual Art Brush Stroke";
    }
  };

  const selectToolAndNotify = (newTool: typeof tool) => {
    setTool(newTool);
    const toolObj = physicalTools.find((pt) => pt.id === newTool);
    const friendlyName = toolObj ? toolObj.name : newTool;
    const desc = getToolActionName(newTool);
    const emoji = toolObj?.emoji || "🎨";

    setTransitionNotification({
      title: friendlyName,
      description: desc,
      emoji: emoji,
    });

    showAlertNotification?.(`🎨 Active Tool Changed: ${friendlyName.toUpperCase()} selected!`);

    // Dismiss notice after 2.5 seconds
    setTimeout(() => {
      setTransitionNotification((curr) => {
        if (curr?.title === friendlyName) return null;
        return curr;
      });
    }, 2500);
  };

  // Raster brightness/contrast state levels
  const [brightness, setBrightness] = useState<number>(0);
  const [contrast, setContrast] = useState<number>(0);

  // Drawing tracking
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [startX, setStartX] = useState<number>(0);
  const [startY, setStartY] = useState<number>(0);

  // Image history for Undo actions
  const [undoHistory, setUndoHistory] = useState<string[]>([]);

  // --- INTERACTIVE DRAGGABLE TOOLS & ADOBE PHOTOSHOPE STYLE MOUSE TRACKING ---
  interface PhysicalTool {
    id: "pencil" | "paintbrush" | "spray" | "eraser" | "blur" | "bucket" | "line" | "rect" | "circle" | "text";
    name: string;
    emoji: string;
    description: string;
    x: number;
    y: number;
    color: string;
  }

  const [physicalTools, setPhysicalTools] = useState<PhysicalTool[]>([
    { id: "spray", name: "Spray Can", emoji: "💨", description: "Puffing colored aerosol mist spray", x: 20, y: 15, color: "#EF103B" },
    { id: "paintbrush", name: "Oil Brush", emoji: "🖌️", description: "Soft watercolor canvas paintbrush", x: 20, y: 85, color: "#3B82F6" },
    { id: "pencil", name: "Pro Pencil", emoji: "✏️", description: "Continuous fine graphite pencil", x: 20, y: 155, color: "#10B981" },
    { id: "eraser", name: "Chunky Eraser", emoji: "🧽", description: "White canvas background remover", x: 20, y: 225, color: "#F472B6" },
    { id: "blur", name: "Smudge Finger", emoji: "👆", description: "Blending watercolor smudge finger", x: 20, y: 295, color: "#14B8A6" },
    { id: "bucket", name: "Paint Bucket", emoji: "🪣", description: "Fills whole layer instantly with paint", x: 20, y: 365, color: "#F59E0B" },
    { id: "text", name: "Foil Stamper", emoji: "🆎", description: "Text typography stamping blocks", x: 20, y: 435, color: "#8B5CF6" },
  ]);

  const [draggedToolId, setDraggedToolId] = useState<string | null>(null);
  const [toolDragOffset, setToolDragOffset] = useState<{ x: number, y: number }>({ x: 0, y: 0 });
  const [mousePos, setMousePos] = useState<{ x: number; y: number; visible: boolean }>({ x: 0, y: 0, visible: false });

  const handleToolPointerDown = (e: React.PointerEvent<HTMLDivElement>, toolId: any) => {
    e.stopPropagation();
    selectToolAndNotify(toolId);
    const toolObj = physicalTools.find((t) => t.id === toolId);
    if (toolObj && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      if (rect) {
        setDraggedToolId(toolId);
        setToolDragOffset({
          x: e.clientX - rect.left - toolObj.x,
          y: e.clientY - rect.top - toolObj.y,
        });
      }
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (draggedToolId) {
      e.stopPropagation();
      const newX = e.clientX - rect.left - toolDragOffset.x;
      const newY = e.clientY - rect.top - toolDragOffset.y;
      
      setPhysicalTools((prev) =>
        prev.map((t) =>
          t.id === draggedToolId
            ? {
                ...t,
                // Keep bounded within the canvas parent container
                x: Math.max(4, Math.min(rect.width - 120, newX)),
                y: Math.max(4, Math.min(rect.height - 70, newY)),
              }
            : t
        )
      );
    }

    // Determine if cursor is hovering inside the outer white canvas card
    const canvas = canvasRef.current;
    let overCanvas = false;
    if (canvas) {
      const canvasRect = canvas.getBoundingClientRect();
      overCanvas = (
        e.clientX >= canvasRect.left &&
        e.clientX <= canvasRect.right &&
        e.clientY >= canvasRect.top &&
        e.clientY <= canvasRect.bottom
      );
    }
    setMousePos({ x, y, visible: overCanvas && isSelected && !draggedToolId });
  };

  const handleContainerPointerUp = () => {
    if (draggedToolId) {
      setDraggedToolId(null);
    }
  };

  const renderFloatingCursorElement = () => {
    if (!mousePos.visible) return null;

    const currentToolObj = physicalTools.find(t => t.id === tool);
    const emoji = currentToolObj?.emoji || "🎨";
    const name = currentToolObj ? currentToolObj.name : "Tool";

    return (
      <div
        className="absolute pointer-events-none z-50 flex items-center gap-1.5 bg-slate-900/90 border border-slate-700/80 text-[10px] text-white px-2 py-1 rounded-lg shadow-2xl uppercase font-sans font-black tracking-wide select-none animate-in fade-in duration-75"
        style={{
          left: `${mousePos.x + 12}px`,
          top: `${mousePos.y + 12}px`,
        }}
      >
        <span className="text-sm">{emoji}</span>
        <span className="font-mono text-[8.5px] text-slate-350">{name}</span>
        {tool !== "eraser" && (
          <span
            className="w-2 h-2 rounded-full border border-white/60 shrink-0 shadow-3xs"
            style={{ backgroundColor: brushColor }}
          />
        )}
      </div>
    );
  };

  const renderPhysicalDeskTools = () => {
    return physicalTools.map((t) => {
      const isCurrentActive = tool === t.id;
      return (
        <div
          key={t.id}
          onPointerDown={(e) => handleToolPointerDown(e, t.id)}
          style={{
            left: `${t.x}px`,
            top: `${t.y}px`,
            touchAction: "none",
          }}
          className={`absolute z-30 w-28 p-1.5 rounded-xl border select-none cursor-grab active:cursor-grabbing shadow-lg flex flex-col items-center justify-between text-center transition-all ${
            isCurrentActive
              ? "bg-slate-900 border-rose-500 ring-2 ring-rose-500/30 text-white scale-105"
              : "bg-slate-950/90 hover:bg-slate-900 hover:border-slate-700 text-slate-300 border-slate-850"
          }`}
          title={`${t.name}: ${t.description}. Click to select this tool, drag me anywhere on your desk workspace!`}
        >
          {/* Draggable Texture Grip Header */}
          <div className="w-full flex items-center justify-between pointer-events-none mb-1">
            <div className="flex gap-0.5 opacity-60">
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
            </div>
            <span className="text-[7px] font-mono font-bold text-slate-500 uppercase tracking-widest leading-none">
              GIMP TOOL
            </span>
            <div className="flex gap-0.5 opacity-60">
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
              <span className="w-0.5 h-0.5 bg-slate-500 rounded-full" />
            </div>
          </div>

          {/* Tool Visual Representation - Cans & Brushes */}
          <div className="relative w-12 h-14 my-1 flex items-center justify-center bg-slate-900/60 rounded-lg border border-slate-800/80 pointer-events-none">
            
            {t.id === "spray" ? (
              <div className="flex flex-col items-center justify-center">
                {/* Aerosol Nozzle */}
                <div className="w-3.5 h-2 bg-slate-400 rounded-t-lg relative">
                  <div style={{ backgroundColor: brushColor }} className="absolute -top-1 left-[5px] w-1 h-1 rounded-full border border-slate-950" />
                </div>
                {/* Aerosol Can Body */}
                <div className="w-7 h-9 bg-gradient-to-r from-slate-200 via-white to-slate-300 rounded-md relative overflow-hidden flex flex-col items-center justify-between p-0.5 border border-slate-400 shadow-sm">
                  <div className="w-full h-1 bg-slate-800" />
                  <span className="text-[12px] leading-tight mt-0.5">💨</span>
                  <div style={{ backgroundColor: brushColor }} className="w-full h-1.5 transition-all" />
                </div>
              </div>
            ) : t.id === "paintbrush" ? (
              <div className="flex flex-col items-center justify-center origin-center rotate-12">
                {/* Wood Handle */}
                <div className="w-1 h-6 bg-amber-700 rounded-t-sm" />
                {/* Silver collar */}
                <div className="w-3 h-1.5 bg-slate-350 border border-slate-400" />
                {/* Bristles dipped in active color */}
                <div style={{ backgroundColor: brushColor }} className="w-2.5 h-3 rounded-b-lg border-t border-slate-900 transition-colors" />
              </div>
            ) : t.id === "pencil" ? (
              <div className="flex flex-col items-center justify-center origin-center -rotate-45">
                {/* Eraser */}
                <div className="w-1.5 h-1 bg-rose-400 rounded-t-sm" />
                {/* Wood Body */}
                <div className="w-1.5 h-7 bg-yellow-400" />
                {/* Sharpened edge */}
                <div className="w-1.5-h-[3px] bg-amber-100 flex items-end justify-center">
                  <div className="w-0.5 h-0.5 bg-slate-800 rounded-b-sm" />
                </div>
              </div>
            ) : t.id === "eraser" ? (
              <div className="flex flex-col items-center justify-center origin-center rotate-[20deg] shadow-xs">
                {/* Pink block */}
                <div className="w-5 h-4 bg-pink-400 rounded-t border border-pink-500" />
                {/* Blue block */}
                <div className="w-5 h-4 bg-blue-400 rounded-b border border-blue-500" />
              </div>
            ) : t.id === "bucket" ? (
              <div className="flex flex-col items-center justify-center relative">
                {/* Bucket handle */}
                <div className="w-[22px] h-2 rounded-t-full border border-slate-400 absolute top-1" />
                {/* Bucket core */}
                <div className="w-6 h-6 bg-zinc-300 rounded-b-sm relative overflow-hidden flex flex-col items-center justify-end p-0.5 border border-zinc-400 z-10 mt-1.5">
                  <div style={{ backgroundColor: brushColor }} className="w-full h-3 rounded-b-xs transition-colors relative" />
                </div>
              </div>
            ) : (
              <span className="text-base select-none animate-bounce">{t.emoji}</span>
            )}
          </div>

          {/* Label name */}
          <div className="w-full mt-0.5">
            <span className="text-[8.5px] font-black uppercase tracking-wide leading-none select-none block truncate">
              {t.name}
            </span>
            <span className="text-[6px] text-slate-400 font-mono scale-90 block leading-tight truncate mt-0.5">
              {isCurrentActive ? "SELECTED" : "DRAG ME"}
            </span>
          </div>
        </div>
      );
    });
  };

  const renderTransitionNotification = () => {
    if (!transitionNotification) return null;
    return (
      <div 
        className="absolute bottom-6 right-6 z-50 flex items-center gap-3 bg-slate-950/98 border border-rose-500/85 px-4.5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom duration-300 max-w-sm pointer-events-none"
        style={{
          boxShadow: "0 20px 45px -12px rgba(239, 16, 59, 0.45)",
        }}
      >
        <span className="text-2xl animate-bounce shrink-0">{transitionNotification.emoji}</span>
        <div className="flex flex-col">
          <span className="text-[7.5px] font-black uppercase text-pink-400 tracking-widest leading-none mb-0.5">TOOL SELECTED</span>
          <h4 className="text-[11px] font-extrabold text-white leading-tight">{transitionNotification.title}</h4>
          <p className="text-[9px] text-zinc-350 mt-0.5 leading-normal">{transitionNotification.description}</p>
        </div>
      </div>
    );
  };

  const renderClickActionIndicator = () => {
    if (!clickActionIndicator) return null;
    return (
      <div
        className="absolute pointer-events-none z-50 flex flex-col bg-slate-950/95 border border-pink-500/80 p-2.5 rounded-xl shadow-2xl backdrop-blur-md select-none transition-all duration-75"
        style={{
          left: `${mousePos.x + 16}px`,
          top: `${mousePos.y - 70}px`,
        }}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-base animate-pulse">{clickActionIndicator.emoji}</span>
          <div>
            <h4 className="text-[8.5px] font-black uppercase tracking-widest text-[#EF103B] leading-none">HOLD DOWN & PAINTING</h4>
            <div className="text-[7.5px] text-slate-350 mt-1 leading-none">
              Line: <span className="text-pink-350 font-bold">{clickActionIndicator.text}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 mt-1.5 pt-1.5 border-t border-slate-900 text-[6.5px] font-mono text-slate-400">
          <span>SIZE: <b className="text-purple-400">{brushSize}px</b></span>
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: brushColor }} />
          <span>OPACITY: <b className="text-pink-400">{Math.round(brushOpacity * 100)}%</b></span>
        </div>
      </div>
    );
  };

  // Initialize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set high-DPI scaling
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 400;
    const height = Math.max(200, rect.height || 300);

    canvas.width = width;
    canvas.height = height;

    // Fill background with elegant default slate background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Save initial blank state
    setUndoHistory([canvas.toDataURL()]);
  }, []);

  // Handle Resize safely while preserving canvas contents
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const newWidth = Math.round(rect.width);
    const newHeight = Math.round(rect.height);

    if (newWidth > 0 && newHeight > 0 && (canvas.width !== newWidth || canvas.height !== newHeight)) {
      // Preserve current contents
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      const tempCtx = tempCanvas.getContext("2d");
      if (tempCtx) {
        tempCtx.drawImage(canvas, 0, 0);
      }

      canvas.width = newWidth;
      canvas.height = newHeight;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, newWidth, newHeight);
        ctx.drawImage(tempCanvas, 0, 0);
      }
    }
  }, [obj.width, obj.height]);

  // Save history state (for GIMP Undo tracking)
  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL();
    setUndoHistory((prev) => {
      const next = [...prev, dataUrl];
      if (next.length > 20) next.shift(); // Keep max 20 history states
      return next;
    });
  };

  // Undo last manipulation
  const handleUndo = () => {
    if (undoHistory.length <= 1) {
      showAlertNotification?.("⚠️ Reached the beginning of artwork history!");
      return;
    }
    const historyCopy = [...undoHistory];
    historyCopy.pop(); // Remove current state
    const previousStateUrl = historyCopy[historyCopy.length - 1];

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      setUndoHistory(historyCopy);
      showAlertNotification?.("↩️ Undo successful!");
    };
    img.src = previousStateUrl;
  };

  // Get pointer coordinates
  const getCoordinates = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  // Canvas drawing handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);
    setIsDrawing(true);
    setStartX(x);
    setStartY(y);

    // Dynamic line/tool click active notification
    const currentToolObj = physicalTools.find((pt) => pt.id === tool);
    const toolEmoji = currentToolObj?.emoji || "🎨";
    const toolActionName = getToolActionName(tool);
    setClickActionIndicator({
      x: mousePos.x || x,
      y: mousePos.y || y,
      text: toolActionName,
      emoji: toolEmoji,
      show: true,
    });

    ctx.save();
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = brushOpacity;

    if (tool === "pencil") {
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (tool === "paintbrush") {
      // Softer shadow brush like GIMP
      ctx.shadowBlur = brushSize / 2;
      ctx.shadowColor = brushColor;
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (tool === "eraser") {
      ctx.strokeStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (tool === "bucket") {
      // Fill entire canvas or pick a section
      ctx.fillStyle = brushColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      saveToHistory();
      setIsDrawing(false);
      setClickActionIndicator(null);
      showAlertNotification?.(`🪣 Bucket-filled canvas with ${brushColor}!`);
    } else if (tool === "text") {
      ctx.font = `bold ${brushSize * 2}px ${objFontFamily || "sans-serif"}`;
      ctx.fillText(typedText, x, y);
      saveToHistory();
      setIsDrawing(false);
      setClickActionIndicator(null);
      showAlertNotification?.("🆎 Stamped customized text overlay on photo!");
    } else if (tool === "spray") {
      // airbrush spray spray interval
      drawSprayAt(x, y, ctx);
    } else if (tool === "blur") {
      applyLocalSmudgeBlur(x, y, ctx);
    }
    ctx.restore();
  };

  const drawSprayAt = (x: number, y: number, ctx: CanvasRenderingContext2D) => {
    const density = brushSize * 3;
    const radius = brushSize * 1.5;
    ctx.fillStyle = brushColor;
    ctx.globalAlpha = brushOpacity;
    for (let i = 0; i < density; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius;
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      ctx.fillRect(px, py, 1.5, 1.5);
    }
  };

  const applyLocalSmudgeBlur = (x: number, y: number, ctx: CanvasRenderingContext2D) => {
    // Basic local blurring brush mimicking smudge/blur
    const radius = Math.max(5, brushSize);
    try {
      const imgData = ctx.getImageData(x - radius, y - radius, radius * 2, radius * 2);
      const data = imgData.data;
      // Simple box blur pass inside radius
      for (let i = 0; i < data.length; i += 4) {
        // Mix current pixel heavily with neighboring pixels
        const nextPixelIdx = (i + 4) % data.length;
        data[i] = (data[i] + data[nextPixelIdx]) / 2;
        data[i + 1] = (data[i + 1] + data[nextPixelIdx + 1]) / 2;
        data[i + 2] = (data[i + 2] + data[nextPixelIdx + 2]) / 2;
      }
      ctx.putImageData(imgData, x - radius, y - radius);
    } catch (e) {
      console.warn("Blur smear bounded out of borders.");
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);

    // Update real-time tooltip position
    if (clickActionIndicator) {
      setClickActionIndicator((prev) => prev ? {
        ...prev,
        x: mousePos.x || x,
        y: mousePos.y || y,
      } : null);
    }

    ctx.save();
    ctx.strokeStyle = brushColor;
    ctx.fillStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = brushOpacity;

    if (tool === "pencil") {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (tool === "paintbrush") {
      ctx.shadowBlur = brushSize / 2;
      ctx.shadowColor = brushColor;
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (tool === "eraser") {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (tool === "spray") {
      drawSprayAt(x, y, ctx);
    } else if (tool === "blur") {
      applyLocalSmudgeBlur(x, y, ctx);
    } else if (tool === "line" || tool === "rect" || tool === "circle") {
      // Outline shape previews in real-time or redraw
      // To show immediate feedback we can restore to last history, then draw overlay preview
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);

        ctx.strokeStyle = brushColor;
        ctx.lineWidth = brushSize;
        ctx.globalAlpha = brushOpacity;

        if (tool === "line") {
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(x, y);
          ctx.stroke();
        } else if (tool === "rect") {
          ctx.strokeRect(startX, startY, x - startX, y - startY);
        } else if (tool === "circle") {
          ctx.beginPath();
          const r = Math.sqrt(Math.pow(x - startX, 2) + Math.pow(y - startY, 2));
          ctx.arc(startX, startY, r, 0, 2 * Math.PI);
          ctx.stroke();
        }
      };
      img.src = undoHistory[undoHistory.length - 1];
    }
    ctx.restore();
  };

  const handlePointerUp = () => {
    if (isDrawing) {
      setIsDrawing(false);
      saveToHistory();
    }
    // Dismiss custom visual feedback overlay
    setClickActionIndicator(null);
  };

  // Clean / Clear Canvas
  const handleClearCanvas = () => {
    if (window.confirm("Initialize clean canvas? This discards current GIMP edits.")) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      saveToHistory();
      showAlertNotification?.("🧹 Canvas wiped completely clean!");
    }
  };

  // Load Preset Backdrops
  const loadBackdrop = (url: string, color?: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (url === "white") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      saveToHistory();
      showAlertNotification?.("🖼 Created clean white canvas backdrop.");
    } else if (url === "chalk") {
      // Custom chalk board pattern with guidelines
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;

      // Vertical lines
      for (let x = 20; x < canvas.width; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      // Horizontal lines
      for (let y = 20; y < canvas.height; y += 30) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
      saveToHistory();
      showAlertNotification?.("📓 Loaded dark chalk-panel drafting template.");
    } else {
      // Draw image
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Cover fit coordinates centered
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveToHistory();
        showAlertNotification?.("🌅 Successfully overlaid stock backdrop template!");
      };
      img.src = url;
    }
  };

  // CUSTOM FILE PHOTO LOADER
  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = canvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              saveToHistory();
              showAlertNotification?.("📸 Loaded custom photograph onto GIMP canvas successfully!");
            }
          }
        };
        img.src = event.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
  };

  // Advanced Pixel Raster Manipulation Functions
  const applyRotate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Temporary copy
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;
    tempCtx.drawImage(canvas, 0, 0);

    // Swap canvas dimensions for 90 degree rotate
    const prevW = canvas.width;
    const prevH = canvas.height;
    canvas.width = prevH;
    canvas.height = prevW;

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((90 * Math.PI) / 180);
    ctx.drawImage(tempCanvas, -prevW / 2, -prevH / 2);

    saveToHistory();
    showAlertNotification?.("🔄 Rotated canvas image 90° degrees!");
  };

  const applyFlip = (dir: "h" | "v") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = canvas.width;
    tempCanvas.height = canvas.height;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;
    tempCtx.drawImage(canvas, 0, 0);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (dir === "h") {
      ctx.scale(-1, 1);
      ctx.drawImage(tempCanvas, -canvas.width, 0);
    } else {
      ctx.scale(1, -1);
      ctx.drawImage(tempCanvas, 0, -canvas.height);
    }
    ctx.restore();

    saveToHistory();
    showAlertNotification?.(dir === "h" ? "↔️ Flipped canvas horizontally!" : "↕️ Flipped canvas vertically!");
  };

  // Pixel Raster Filters
  const applyRasterFilter = (filterType: "grayscale" | "invert" | "sepia" | "polaroid" | "cold" | "vivid") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        if (filterType === "grayscale") {
          const avg = 0.3 * r + 0.59 * g + 0.11 * b;
          data[i] = avg;
          data[i + 1] = avg;
          data[i + 2] = avg;
        } else if (filterType === "invert") {
          data[i] = 255 - r;
          data[i + 1] = 255 - g;
          data[i + 2] = 255 - b;
        } else if (filterType === "sepia") {
          data[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          data[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
          data[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        } else if (filterType === "polaroid") {
          // Yellowish retro photo tint
          data[i] = Math.min(255, r * 1.1 + 10);
          data[i + 1] = Math.min(255, g * 1.0 + 15);
          data[i + 2] = Math.max(0, b * 0.8 - 10);
        } else if (filterType === "cold") {
          // Deep blue cool freeze tint
          data[i] = Math.max(0, r * 0.85);
          data[i + 1] = Math.min(255, g * 1.05 + 10);
          data[i + 2] = Math.min(255, b * 1.3 + 20);
        } else if (filterType === "vivid") {
          // Saturating RGB colors
          data[i] = Math.min(255, r * 1.25);
          data[i + 1] = Math.min(255, g * 1.25);
          data[i + 2] = Math.min(255, b * 1.25);
        }
      }

      ctx.putImageData(imgData, 0, 0);
      saveToHistory();
      showAlertNotification?.(`🎨 Applied global ${filterType} GIMP layer filter!`);
    } catch (err) {
      showAlertNotification?.("❌ Error accessing canvas pixels. Canvas might be tainted by external asset.");
    }
  };

  // Adjust Brightness & Contrast dynamically
  const applyBrightnessContrast = (brightVal: number, contrastVal: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      // Revert to baseline state before applying sliders, to avoid cumulative error
      if (undoHistory.length > 0) {
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);

          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imgData.data;

          const factor = (259 * (contrastVal + 255)) / (255 * (259 - contrastVal));

          for (let i = 0; i < data.length; i += 4) {
            let r = data[i] + brightVal;
            let g = data[i + 1] + brightVal;
            let b = data[i + 2] + brightVal;

            r = factor * (r - 128) + 128;
            g = factor * (g - 128) + 128;
            b = factor * (b - 128) + 128;

            data[i] = Math.min(255, Math.max(0, r));
            data[i + 1] = Math.min(255, Math.max(0, g));
            data[i + 2] = Math.min(255, Math.max(0, b));
          }

          ctx.putImageData(imgData, 0, 0);
        };
        // Load the state before the range adjusted
        img.src = undoHistory[undoHistory.length - 2] || undoHistory[0];
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `gimp-creation-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showAlertNotification?.("📥 Saved. Downloaded your custom GIMP artwork!");
  };

  const isSelected = activeSelectedObjId === obj.id;

  return (
    <div
      ref={containerRef}
      onFocus={() => setActiveSelectedObjId(obj.id)}
      onPointerDown={(e) => {
        if (isSelected) {
          e.stopPropagation();
        }
      }}
      onPointerMove={(e) => {
        if (isSelected) {
          e.stopPropagation();
        }
      }}
      className="flex flex-col h-full bg-slate-950 font-sans text-xs text-white select-none overflow-hidden relative"
    >
      {/* 🔒 SELECTION COVER FOR UNSELECTED STATE */}
      {!isSelected && (
        <div 
          onClick={(e) => {
            e.stopPropagation();
            setActiveSelectedObjId(obj.id);
          }}
          className="absolute inset-0 bg-slate-950/75 backdrop-blur-[1px] z-50 flex flex-col items-center justify-center cursor-pointer select-none transition-all hover:bg-slate-950/55"
        >
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 shadow-2xl text-center max-w-[280px]">
            <span className="text-3xl mb-1.5 inline-block animate-pulse">🎨</span>
            <h4 className="text-xs font-black uppercase text-pink-400 tracking-wider">GIMP PAINT ACTIVE</h4>
            <p className="text-[10px] text-zinc-300 mt-1.5 leading-normal">
              Click anywhere inside this Studio container to select & activate the painting controls.
            </p>
          </div>
        </div>
      )}

      {/* 🛠️ GIMP HEADER TOOLBAR WITH EDIT CONTROLS */}
      <div className="bg-slate-900 border-b border-slate-800 p-2 shrink-0 flex flex-col gap-2 relative z-10 transition-all shadow-md">
        
        {/* Row 1: Brush styles and options */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          {/* Tool selectors */}
          <div className="flex items-center gap-1.5 overflow-x-auto pr-1">
            <span className="text-[9px] font-black uppercase text-pink-400 tracking-wider">Tool:</span>
            {[
              { id: "paintbrush", label: "Brush" },
              { id: "pencil", label: "Pen" },
              { id: "spray", label: "Spray" },
              { id: "eraser", label: "Eraser" },
              { id: "blur", label: "Smug" },
              { id: "bucket", label: "Bucket" },
              { id: "line", label: "Line" },
              { id: "rect", label: "Rect" },
              { id: "circle", label: "Ellip" },
              { id: "text", label: "Text" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectToolAndNotify(t.id as any)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase transition-all flex items-center shrink-0 cursor-pointer ${
                  tool === t.id
                    ? "bg-[#EF103B] text-white border border-red-500 shadow-sm scale-105"
                    : "bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Quick Color Presets */}
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-black uppercase text-pink-400 tracking-wider">Palette:</span>
            {["#EF103B", "#10B981", "#3B82F6", "#F59E0B", "#8B5CF6", "#FFFFFF", "#000000"].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setBrushColor(hex)}
                style={{ backgroundColor: hex }}
                className={`w-3.5 h-3.5 rounded border cursor-pointer transition-all ${
                  brushColor.toLowerCase() === hex.toLowerCase() ? "ring-2 ring-white scale-110" : "border-slate-700"
                }`}
              />
            ))}
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrushColor(e.target.value)}
              className="w-4.5 h-4.5 rounded bg-transparent border-0 cursor-pointer p-0 shrink-0 ml-1"
              title="Custom Hex Picker"
            />
          </div>
        </div>

        {/* Row 2: Brush Settings / Text inputs */}
        <div className="flex flex-wrap items-center gap-4 justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {/* Brush Size Slider */}
            <div className="flex items-center gap-1.5">
              <span className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest leading-none">Size:</span>
              <span className="text-[10px] font-mono text-purple-400 font-extrabold w-5 shrink-0 select-none">
                {brushSize}px
              </span>
              <input
                type="range"
                min="1"
                max="50"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                className="w-16 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
            </div>

            {/* Opacity Slider */}
            <div className="flex items-center gap-1.5">
              <span className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest leading-none">Opacity:</span>
              <span className="text-[10px] font-mono text-pink-400 font-extrabold w-8 shrink-0 select-none">
                {Math.round(brushOpacity * 100)}%
              </span>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={brushOpacity}
                onChange={(e) => setBrushOpacity(parseFloat(e.target.value))}
                className="w-16 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-pink-500"
              />
            </div>

            {/* Text stamper field */}
            {tool === "text" && (
              <div className="flex items-center gap-1 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-850">
                <span className="text-[8.5px] text-pink-400 font-black">STAMP:</span>
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  className="bg-transparent text-[10px] font-bold text-white focus:outline-none w-24 outline-none border-none p-0 focus:ring-0 leading-none"
                  placeholder="Stamp text..."
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-[10px] rounded font-bold flex items-center gap-1 cursor-pointer"
              title="Undo last GIMP drawing stroke"
            >
              <Undo2 className="w-3 h-3 text-pink-400" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={handleClearCanvas}
              className="px-2 py-1 bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-700 text-[10px] rounded font-bold flex items-center gap-1 cursor-pointer text-red-400 hover:text-red-300"
              title="Wipe canvas completely"
            >
              <Trash2 className="w-3 h-3" />
              <span>Wipe</span>
            </button>
          </div>
        </div>

        {/* Row 3: Image Operations & Backdrops */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-2 text-[10px]">
          {/* File Upload and Save */}
          <div className="flex items-center gap-2">
            <label className="px-2 py-1 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-800 text-indigo-300 rounded font-black cursor-pointer flex items-center gap-1 text-[9.5px] tracking-wide">
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>Import Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleDownload}
              className="px-2 py-1 bg-[#EF103B] hover:opacity-90 text-white rounded font-black flex items-center gap-0.5 text-[9.5px] tracking-wide cursor-pointer"
              title="Save layered PNG file to disk"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PNG</span>
            </button>
          </div>

          {/* Preset templates selector */}
          <div className="flex items-center gap-1">
            <span className="text-[9px] font-black uppercase text-slate-400">Backdrop:</span>
            <select
              onChange={(e) => {
                if (e.target.value) {
                  loadBackdrop(e.target.value);
                  e.target.value = ""; // Reset
                }
              }}
              className="bg-slate-800 border border-slate-700 text-[9.5px] font-bold rounded px-1 w-28 text-white outline-none focus:border-pink-500 cursor-pointer"
            >
              <option value="">-- Apply Preset --</option>
              {STOCK_BACKDRAPS.map((b) => (
                <option key={b.name} value={b.url}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Advanced Raster transformation operations */}
          <div className="flex items-center gap-1 border-l border-slate-800 pl-2">
            <span className="text-[8.5px] font-black text-slate-500 uppercase leading-none mr-1 select-none">IMAGE/TRANSFORM:</span>
            <button
              type="button"
              onClick={applyRotate}
              className="p-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded shrink-0 cursor-pointer"
              title="Rotate canvas counterclockwise 90 degrees"
            >
              <RotateCw className="w-3 h-3 text-pink-400" />
            </button>
            <button
              type="button"
              onClick={() => applyFlip("h")}
              className="px-1 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[9px] rounded shrink-0 font-extrabold cursor-pointer"
              title="Flip canvas horizontally"
            >
              Flip H
            </button>
            <button
              type="button"
              onClick={() => applyFlip("v")}
              className="px-1 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[9px] rounded shrink-0 font-extrabold cursor-pointer"
              title="Flip canvas vertically"
            >
              Flip V
            </button>
          </div>
        </div>

        {/* Row 4: GIMP manipulation filters */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 text-[9px]">
          <span className="text-[8.5px] font-black text-slate-500 uppercase leading-none mr-2 select-none">Raster Filters:</span>
          {[
            { tag: "grayscale", label: "Grayscale Mono" },
            { tag: "invert", label: "Invert Colors" },
            { tag: "sepia", label: "Sepia Vintage" },
            { tag: "polaroid", label: "Polaroid Film" },
            { tag: "cold", label: "Ice Frost" },
            { tag: "vivid", label: "Vivid Saturate" },
          ].map((f) => (
            <button
              key={f.tag}
              type="button"
              onClick={() => applyRasterFilter(f.tag as any)}
              className="bg-slate-800 hover:bg-slate-750 text-slate-200 border border-slate-720 text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer transition-all hover:scale-105 hover:text-white"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 🔮 CANVAS LAYER WRAPPER */}
      <div 
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerLeave={handleContainerPointerUp}
        className="grow bg-slate-900 flex items-center justify-center p-3 overflow-hidden relative select-none"
      >
        
        {/* Transparent grid checkers representing Alpha transparency, like Photoshop & GIMP */}
        <div className="absolute inset-0 bg-white pointer-events-none" style={{
          backgroundImage: "radial-gradient(#F3F4F6 20%, transparent 20%), radial-gradient(#F3F4F6 20%, transparent 20%)",
          backgroundSize: "20px 20px",
          backgroundPosition: "0 0, 10px 10px",
          opacity: 0.1
        }} />

        {/* Floating Custom Indicator following the cursor (like photoshop) */}
        {renderFloatingCursorElement()}

        {/* Real-time custom indicators for clicks, tool selections and active line/brush painting holding */}
        {renderTransitionNotification()}
        {renderClickActionIndicator()}

        {/* Draggable physical brushes & cans overlay inside GIMP Studio */}
        {renderPhysicalDeskTools()}

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          style={{
            touchAction: "none",
            boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
          }}
          className="bg-white border-2 border-slate-950 rounded-xl max-w-full grow cursor-crosshair transition-[shadow,transform]"
        />
      </div>

      {/* 📊 GIMP STATUS FOOTER */}
      <div className="bg-slate-950 text-slate-400 p-1.5 font-mono text-[8px] flex items-center justify-between tracking-wider select-none border-t border-slate-900">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full cursor-ping bg-green-500 shrink-0" />
          <span>GIMP CANVAS RUNNING: {canvasRef.current ? `${canvasRef.current.width}x${canvasRef.current.height}` : "Init"}</span>
        </div>
        <div className="flex items-center gap-2">
          <span>Active Layer ID: {obj.id.slice(-5)}</span>
          <span className="text-pink-500 font-extrabold uppercase bg-pink-950/40 px-1 py-0.5 rounded border border-pink-950">Whiteboard Layer</span>
        </div>
      </div>
    </div>
  );
};
