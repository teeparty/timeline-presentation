export interface SubTimer {
  id: string;
  name: string;
  duration: number; // duration in minutes (can be decimal, e.g. 0.5 or 15)
  color: string;     // Tailwind-compatible or HEX color for visual indicator
  textColor?: string; // Custom text HEX color for visual contrast/personalization
  description: string;
  voiceDisabled?: boolean; // Turn off voice guide for this section
  customSpeech?: string;  // Custom voice guide speech
}

export interface Period {
  id: string;
  type: 'period';
  name: string;
  subTimers: SubTimer[];
  color?: string;      // Custom background color of the period block chunk
  textColor?: string;  // Custom text color inside period headings/metadata
  voiceDisabled?: boolean; // Turn off voice guide for this entire period
  subtitle?: string;      // Multi-line subtext shown below Period name
  durationLabel?: string; // E.g., 'bye'
  sizeLabel?: string;     // E.g., 'xxs', 's', 'm', 'L'
  tag?: string;           // E.g., 'yes', 'same'
  displaySingleTime?: boolean; // Show only start time (no range)
  customSpeech?: string;  // Custom voice guide speech
  decluttered?: boolean;   // Hides individual row editing menu and reduces text
}

export interface Transition {
  id: string;
  type: 'transition';
  name?: string;     // Optional name for transition
  duration: number;  // duration in minutes
  voiceDisabled?: boolean; // Turn off voice guide for this transition
  subtitle?: string;      // Multi-line subtext shown below Transition name
  durationLabel?: string; // E.g., 'bye'
  sizeLabel?: string;     // E.g., 'xxs', 's', 'm', 'L'
  tag?: string;           // E.g., 'yes', 'same'
  displaySingleTime?: boolean; // Show only start time (no range)
  color?: string;      // Custom background color
  textColor?: string;  // Custom text color
  customSpeech?: string;  // Custom voice guide speech
  decluttered?: boolean;   // Hides individual row editing menu and reduces text
}

export type ScheduleItem = Period | Transition;

export interface BellSchedule {
  baseStartTime: string; // "HH:MM" (e.g. "08:00")
  items: ScheduleItem[];
}

// Helper types for state management and dragging
export interface DraggedSubTimerPayload {
  sourcePeriodId: string;
  subTimerId: string;
}

export interface CustomLogo {
  dataUrl?: string;
  fileName: string;
  fileType: string;
}

