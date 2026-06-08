import React from 'react';
import { X, Clock, Palette, AlignLeft, Sparkles, Copy } from 'lucide-react';
import { SubTimer } from '../types';
import { 
  colorMap, 
  PRESET_COLORS, 
  resolveSubTimerColors,
  getSavedCustomColors,
  saveCustomColor,
  removeSavedCustomColor
} from '../lib/colors';

interface SubTimerModalProps {
  isOpen: boolean;
  subTimer: SubTimer | null;
  mode: 'edit' | 'view';
  onClose: () => void;
  onSave?: (updated: SubTimer) => void;
}

export { colorMap }; // For backward compatibility with imports

export default function SubTimerModal({ isOpen, subTimer, mode, onClose, onSave }: SubTimerModalProps) {
  const [name, setName] = React.useState('');
  const [duration, setDuration] = React.useState<number>(15);
  const [color, setColor] = React.useState('indigo');
  const [textColor, setTextColor] = React.useState<string | undefined>(undefined);
  const [description, setDescription] = React.useState('');
  const [voiceDisabled, setVoiceDisabled] = React.useState(false);
  
  const [savedColors, setSavedColors] = React.useState<string[]>(() => getSavedCustomColors());

  React.useEffect(() => {
    const handleUpdate = () => {
      setSavedColors(getSavedCustomColors());
    };
    window.addEventListener('custom-colors-updated', handleUpdate);
    return () => window.removeEventListener('custom-colors-updated', handleUpdate);
  }, []);

  React.useEffect(() => {
    if (subTimer) {
      setName(subTimer.name);
      setDuration(subTimer.duration);
      setColor(subTimer.color);
      setTextColor(subTimer.textColor);
      setDescription(subTimer.description || '');
      setVoiceDisabled(subTimer.voiceDisabled || false);
    }
  }, [subTimer]);


  if (!isOpen || !subTimer) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (onSave) {
      onSave({
        ...subTimer,
        name: name.trim(),
        duration: Math.max(0.1, Number(duration)),
        color,
        textColor,
        description: description.trim(),
        voiceDisabled,
      });
    }
  };

  const resolved = resolveSubTimerColors(color, textColor);

  return (
    <div id="subtimer-modal-overlay" className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={(e) => {
      if ((e.target as HTMLElement).id === "subtimer-modal-overlay") onClose();
    }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header decoration */}
        <div 
          className="h-2" 
          style={resolved.accentStyle || { backgroundColor: '#4f46e5' }}
        />

        <div className="p-6">
          <div className="flex justify-between items-start mb-4">
            <h3 className="font-sans font-semibold text-lg text-slate-900 flex items-center gap-2">
              {mode === 'edit' ? (
                <>
                  <Sparkles className="w-5 h-5 text-indigo-500" />
                  Edit Sub-Timer
                </>
              ) : (
                <>
                  <Clock className="w-5 h-5 text-indigo-500" />
                  Sub-Timer Details
                </>
              )}
            </h3>
            <button 
              id="subtimer-modal-close-btn"
              onClick={onClose} 
              className="text-slate-400 hover:text-slate-650 rounded-lg p-1 hover:bg-slate-50 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {mode === 'view' ? (
            <div className="space-y-4 font-sans text-slate-700">
              <div className="flex items-center gap-3">
                <span 
                  style={resolved.bgStyle}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider ${resolved.bgClass} ${resolved.textClass} border ${resolved.borderClass}`}
                >
                  <span style={resolved.textStyle}>
                    {color.toUpperCase()}
                  </span>
                </span>
                <span className="text-slate-400 text-sm">•</span>
                <span className="font-mono text-sm font-medium bg-slate-100 px-2 py-0.5 rounded text-slate-850 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  {duration} mins
                </span>
                <span className={`font-mono text-sm font-medium px-2.5 py-0.5 rounded flex items-center gap-1.5 ${!subTimer.voiceDisabled ? 'bg-emerald-50 border border-emerald-200/50 text-emerald-700' : 'bg-rose-50 border border-rose-200/50 text-rose-650'}`}>
                  {!subTimer.voiceDisabled ? 'Voice On' : 'Muted'}
                </span>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Name</label>
                <div className="text-xl font-semibold text-slate-950 mt-1">{name}</div>
              </div>

              {description && (
                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">Description</label>
                  <p className="bg-slate-50/50 border border-slate-100 p-3 rounded-xl text-sm leading-relaxed text-slate-600 italic whitespace-normal">
                    "{description}"
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  id="subtimer-modal-done-btn"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-medium transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Sub-Timer Name
                </label>
                <input
                  id="subtimer-input-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Vocab Review, Silent Reading"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-sans text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium text-slate-900"
                />
              </div>

              {/* Duration */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Duration (Minutes)
                </label>
                <div className="relative">
                  <input
                    id="subtimer-input-duration"
                    type="number"
                    step="any"
                    min="0.1"
                    required
                    value={duration}
                    onChange={(e) => setDuration(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-900 font-medium"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-400 pointer-events-none">
                    mins
                  </span>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                    Description / Instruction (Optional)
                  </label>
                  <textarea
                    id="subtimer-input-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell students what to do during this time..."
                    rows={2}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-sans text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-slate-800"
                  />
                </div>

                {/* Voice Guide Settings specific to this subtimer cell */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/60 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 font-sans">
                      Voice Guide Speaker
                    </label>
                    <p className="text-[10px] text-slate-500 leading-tight">Read this section name aloud during transition</p>
                  </div>
                  <button
                    id="modal-toggle-voice"
                    type="button"
                    onClick={() => setVoiceDisabled(!voiceDisabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${!voiceDisabled ? 'bg-emerald-550 bg-emerald-500' : 'bg-slate-200'}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${!voiceDisabled ? 'translate-x-5' : 'translate-x-0'}`}
                    />
                  </button>
                </div>
              </div>

              {/* Color Preset Palette */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Visual Preset Slices</span>
                  {color.startsWith('#') && (
                    <span className="text-[10px] bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded font-mono font-bold">
                      Custom Hex Active
                    </span>
                  )}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {PRESET_COLORS.map((preset) => {
                    const presetTheme = colorMap[preset.value];
                    const isSelected = color === preset.value;
                    return (
                      <button
                        id={`subtimer-color-${preset.value}`}
                        key={preset.value}
                        type="button"
                        onClick={() => {
                          setColor(preset.value);
                        }}
                        className={`group relative flex flex-col items-center justify-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? `${presetTheme.bg} ${presetTheme.border} ring-2 ring-indigo-500/40`
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className={`w-4 h-4 rounded-full ${presetTheme.accent} mb-1 shadow-sm`} />
                        <span className="text-[10px] font-medium text-slate-500 truncate w-full">
                          {preset.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom HEX Color Picker Override */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Custom HTML Pickers
                </span>
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 space-y-1">
                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Segment Block (HEX)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={color.startsWith('#') ? color : '#6366f1'}
                        onChange={(e) => setColor(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer overflow-hidden p-0 bg-transparent"
                        title="Choose Custom Segment Color"
                      />
                      <input
                        type="text"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        placeholder="#6366f1"
                        className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-indigo-400 text-slate-800"
                      />
                      {color.startsWith('#') && !savedColors.includes(color.toLowerCase()) && (
                        <button
                          type="button"
                          onClick={() => saveCustomColor(color)}
                          className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-md whitespace-nowrap"
                          title="Save this block color to palette"
                        >
                          Save Bg
                        </button>
                      )}
                    </div>

                    {/* BG Saved Colors Selector */}
                    {savedColors.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5 items-center">
                        <span className="text-[9px] text-slate-400 font-semibold uppercase mr-1">Palette:</span>
                        {savedColors.map((sc) => (
                          <div key={`bg-sc-${sc}`} className="group relative">
                            <button
                              type="button"
                              onClick={() => setColor(sc)}
                              className="w-5 h-5 rounded border border-slate-300 transition-transform hover:scale-110 cursor-pointer shadow-3xs"
                              style={{ backgroundColor: sc }}
                              title={`Set Block Color: ${sc}`}
                            />
                            <button
                              type="button"
                              onClick={() => removeSavedCustomColor(sc)}
                              className="absolute -top-1.5 -right-1.5 hidden group-hover:block bg-rose-500 text-white rounded-full w-3 h-3 flex items-center justify-center text-[8px] font-bold"
                              title="Delete color"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider font-sans">
                      Text Override (HEX)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={textColor || '#1e293b'}
                        onChange={(e) => setTextColor(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer overflow-hidden p-0 bg-transparent"
                        title="Choose Text Color"
                      />
                      <input
                        type="text"
                        value={textColor || ''}
                        onChange={(e) => setTextColor(e.target.value ? e.target.value : undefined)}
                        placeholder="Contrast text"
                        className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-xs focus:ring-1 focus:ring-indigo-400 text-slate-800"
                      />
                      {textColor && textColor.startsWith('#') && !savedColors.includes(textColor.toLowerCase()) && (
                        <button
                          type="button"
                          onClick={() => saveCustomColor(textColor)}
                          className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-md whitespace-nowrap"
                          title="Save this text color to palette"
                        >
                          Save Text
                        </button>
                      )}
                      {textColor && (
                        <button
                          type="button"
                          onClick={() => setTextColor(undefined)}
                          className="text-[10px] text-rose-500 hover:underline hover:font-bold whitespace-nowrap"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Text Saved Colors Selector */}
                    {savedColors.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5 items-center">
                        <span className="text-[9px] text-slate-400 font-semibold uppercase mr-1">Palette:</span>
                        {savedColors.map((sc) => (
                          <div key={`txt-sc-${sc}`} className="group relative">
                            <button
                              type="button"
                              onClick={() => setTextColor(sc)}
                              className="w-5 h-5 rounded border border-slate-300 transition-transform hover:scale-110 cursor-pointer shadow-3xs"
                              style={{ backgroundColor: sc }}
                              title={`Set Text Color: ${sc}`}
                            />
                            <button
                              type="button"
                              onClick={() => removeSavedCustomColor(sc)}
                              className="absolute -top-1.5 -right-1.5 hidden group-hover:block bg-rose-500 text-white rounded-full w-3 h-3 flex items-center justify-center text-[8px] font-bold"
                              title="Delete color"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex gap-3 justify-end">
                <button
                  id="subtimer-cancel-btn"
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="subtimer-save-btn"
                  type="submit"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-medium transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
