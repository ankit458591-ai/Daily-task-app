import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  Circle, 
  BookOpen, 
  Languages, 
  Rocket, 
  Sun, 
  Moon, 
  Plus, 
  Trash2, 
  RefreshCw,
  Clock,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from './lib/utils';
import { geminiService, VocabWord, EntrepreneurshipLesson, EnglishPrompt } from './services/gemini';
import Markdown from 'react-markdown';

// --- Types ---

interface Task {
  id: string;
  text: string;
  completed: boolean;
  reminderTime?: string; // HH:mm format
  notified?: boolean;
}

interface SectionReminder {
  time: string;
  notified: boolean;
}

interface DailyState {
  date: string;
  morningRoutine: {
    meditation: boolean;
    exercise: boolean;
  };
  readingPages: number;
  vocab: VocabWord[];
  vocabCompleted: string[]; // words learned
  entrepreneurshipStep: number;
  entrepreneurshipLesson: EntrepreneurshipLesson | null;
  englishPrompt: EnglishPrompt | null;
  tasks: Task[];
  reminders: {
    morning: SectionReminder;
    reading: SectionReminder;
    vocab: SectionReminder;
    entrepreneurship: SectionReminder;
    english: SectionReminder;
  };
}

// --- Components ---

const Card = ({ children, className, title, icon: Icon, reminder, onReminderChange }: { 
  children: React.ReactNode, 
  className?: string, 
  title?: string, 
  icon?: any,
  reminder?: string,
  onReminderChange?: (time: string) => void
}) => (
  <div className={cn("bg-white rounded-3xl p-6 shadow-sm border border-black/5", className)}>
    {title && (
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          {Icon && <Icon className="w-5 h-5 text-emerald-600" />}
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        </div>
        {onReminderChange && (
          <div className="flex items-center gap-1 bg-black/5 px-2 py-1 rounded-xl">
            <Clock className="w-3 h-3 text-black/40" />
            <input 
              type="time" 
              value={reminder || ""} 
              onChange={(e) => onReminderChange(e.target.value)}
              className="bg-transparent border-none text-[10px] font-mono outline-none w-16"
            />
          </div>
        )}
      </div>
    )}
    {children}
  </div>
);

const Checkbox = ({ checked, onChange, label }: { checked: boolean, onChange: () => void, label: string }) => (
  <button 
    onClick={onChange}
    className="flex items-center gap-3 group text-left w-full p-3 rounded-xl hover:bg-black/5 active:bg-black/10 transition-colors min-h-[44px]"
  >
    {checked ? (
      <CheckCircle2 className="w-6 h-6 text-emerald-500 fill-emerald-50 shrink-0" />
    ) : (
      <Circle className="w-6 h-6 text-black/20 group-hover:text-black/40 shrink-0" />
    )}
    <span className={cn("text-sm font-medium transition-all", checked ? "text-black/40 line-through" : "text-black/80")}>
      {label}
    </span>
  </button>
);

export default function App() {
  const [state, setState] = useState<DailyState | null>(null);
  const [loading, setLoading] = useState(true);
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const [activeAlarms, setActiveAlarms] = useState<Task[]>([]);

  const today = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    // Check permission
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }

    const saved = localStorage.getItem('daily_growth_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.date === today) {
        // Migration for reminders
        if (!parsed.reminders) {
          parsed.reminders = {
            morning: { time: "07:30", notified: false },
            reading: { time: "09:00", notified: false },
            vocab: { time: "10:00", notified: false },
            entrepreneurship: { time: "14:00", notified: false },
            english: { time: "16:00", notified: false }
          };
        }
        setState(parsed);
        setLoading(false);
        return;
      }
    }
    
    // Initialize for new day
    initNewDay();
  }, []);

  // Notification & Alarm Checker
  useEffect(() => {
    if (!state) return;

    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = format(now, 'HH:mm');
      
      // 1. Task Reminders
      const tasksToNotify = state.tasks.filter(t => 
        !t.completed && 
        !t.notified && 
        t.reminderTime === currentTime
      );

      // 2. Section Reminders
      const sectionAlarms: { id: string, text: string, reminderTime: string }[] = [];
      const updatedReminders = { ...state.reminders };
      let remindersChanged = false;

      Object.entries(state.reminders).forEach(([key, reminder]) => {
        if (reminder.time === currentTime && !reminder.notified) {
          sectionAlarms.push({
            id: `section-${key}`,
            text: `${key.charAt(0).toUpperCase() + key.slice(1)} Time!`,
            reminderTime: reminder.time
          });
          updatedReminders[key as keyof typeof state.reminders].notified = true;
          remindersChanged = true;
        }
      });

      if (tasksToNotify.length > 0 || sectionAlarms.length > 0) {
        const allToNotify = [
          ...tasksToNotify,
          ...sectionAlarms.map(a => ({ id: a.id, text: a.text, reminderTime: a.reminderTime, completed: false, notified: true }))
        ];

        // Browser Notification
        if (notificationPermission === 'granted') {
          allToNotify.forEach(item => {
            new Notification("Growth Reminder", {
              body: item.text,
              icon: "/favicon.ico"
            });
          });
        }

        // Visual Alarm Overlay
        setActiveAlarms(prev => [...prev, ...allToNotify]);
        
        // Audio Alert
        try {
          const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
          audio.play();
        } catch (e) {
          console.error("Audio play failed", e);
        }

        // Update state
        updateState(s => ({
          ...s,
          tasks: s.tasks.map(t => 
            tasksToNotify.some(tn => tn.id === t.id) ? { ...t, notified: true } : t
          ),
          reminders: updatedReminders
        }));
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [state, notificationPermission]);

  // Tab Flashing Effect
  useEffect(() => {
    if (activeAlarms.length === 0) {
      document.title = "Daily Growth Tracker";
      return;
    }

    let isOriginal = true;
    const flashInterval = setInterval(() => {
      document.title = isOriginal ? "⏰ TASK DUE!" : "Daily Growth Tracker";
      isOriginal = !isOriginal;
    }, 1000);

    return () => {
      clearInterval(flashInterval);
      document.title = "Daily Growth Tracker";
    };
  }, [activeAlarms]);

  const dismissAlarm = (id: string) => {
    setActiveAlarms(prev => prev.filter(a => a.id !== id));
  };

  const requestPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    }
  };

  const initNewDay = async () => {
    setLoading(true);
    try {
      const [vocab, lesson, english] = await Promise.all([
        geminiService.getDailyVocab(),
        geminiService.getEntrepreneurshipLesson(1),
        geminiService.getEnglishSpeakingPrompt()
      ]);

      const newState: DailyState = {
        date: today,
        morningRoutine: { meditation: false, exercise: false },
        readingPages: 0,
        vocab,
        vocabCompleted: [],
        entrepreneurshipStep: 1,
        entrepreneurshipLesson: lesson,
        englishPrompt: english,
        tasks: [],
        reminders: {
          morning: { time: "07:30", notified: false },
          reading: { time: "09:00", notified: false },
          vocab: { time: "10:00", notified: false },
          entrepreneurship: { time: "14:00", notified: false },
          english: { time: "16:00", notified: false }
        }
      };
      
      setState(newState);
      saveState(newState);
    } catch (error) {
      console.error("Failed to initialize day:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveState = (s: DailyState) => {
    localStorage.setItem('daily_growth_state', JSON.stringify(s));
  };

  const updateState = (updater: (prev: DailyState) => DailyState) => {
    setState(prev => {
      if (!prev) return null;
      const next = updater(prev);
      saveState(next);
      return next;
    });
  };

  const toggleMorning = (key: 'meditation' | 'exercise') => {
    updateState(s => ({
      ...s,
      morningRoutine: { ...s.morningRoutine, [key]: !s.morningRoutine[key] }
    }));
  };

  const addTask = () => {
    if (!newTaskText.trim()) return;
    updateState(s => ({
      ...s,
      tasks: [...s.tasks, { 
        id: Math.random().toString(36).substr(2, 9), 
        text: newTaskText, 
        completed: false,
        reminderTime: newTaskTime || undefined,
        notified: false
      }]
    }));
    setNewTaskText('');
    setNewTaskTime('');
  };

  const toggleTask = (id: string) => {
    updateState(s => ({
      ...s,
      tasks: s.tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t)
    }));
  };

  const deleteTask = (id: string) => {
    updateState(s => ({
      ...s,
      tasks: s.tasks.filter(t => t.id !== id)
    }));
  };

  const nextLesson = async () => {
    if (!state) return;
    setLoading(true);
    try {
      const nextStep = state.entrepreneurshipStep + 1;
      const lesson = await geminiService.getEntrepreneurshipLesson(nextStep);
      updateState(s => ({
        ...s,
        entrepreneurshipStep: nextStep,
        entrepreneurshipLesson: lesson
      }));
    } catch (error) {
      console.error("Failed to load next lesson:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateReminder = (key: keyof DailyState['reminders'], time: string) => {
    updateState(s => ({
      ...s,
      reminders: {
        ...s.reminders,
        [key]: { ...s.reminders[key], time, notified: false }
      }
    }));
  };

  if (loading && !state) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h1 className="text-2xl font-serif italic text-black/80">Preparing your day...</h1>
        <p className="text-black/40 mt-2">Generating personalized vocabulary and lessons.</p>
      </div>
    );
  }

  if (!state) return null;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-black/90 font-sans pb-20">
      {/* Alarm Overlays */}
      {activeAlarms.length > 0 && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-md">
          <div className="bg-white rounded-[40px] p-10 max-w-md w-full shadow-2xl text-center animate-in zoom-in duration-300">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
              <Clock className="w-10 h-10 text-emerald-600" />
            </div>
            <h2 className="text-3xl font-serif font-bold mb-2">Task Alarm!</h2>
            <p className="text-black/40 mb-8 uppercase tracking-widest text-xs font-mono">Time to take action</p>
            
            <div className="space-y-4 mb-10">
              {activeAlarms.map(alarm => (
                <div key={alarm.id} className="p-4 bg-black/5 rounded-2xl border border-black/5">
                  <p className="font-medium text-lg">{alarm.text}</p>
                  <p className="text-xs text-black/40 font-mono mt-1">{alarm.reminderTime}</p>
                </div>
              ))}
            </div>

            <button 
              onClick={() => setActiveAlarms([])}
              className="w-full py-4 bg-black text-white rounded-2xl font-bold hover:bg-black/80 transition-all shadow-lg active:scale-95"
            >
              Dismiss All
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="px-6 pt-12 pb-8 max-w-4xl mx-auto">
        <div className="flex justify-between items-end">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-black/40 mb-1">
              {format(new Date(), 'EEEE, MMMM do')}
            </p>
            <h1 className="text-4xl font-serif font-bold tracking-tight">Daily Growth</h1>
          </div>
          <div className="bg-emerald-50 text-emerald-700 px-4 py-2 rounded-2xl text-sm font-medium flex items-center gap-2 border border-emerald-100">
            <Sparkles className="w-4 h-4" />
            Day {state.entrepreneurshipStep}
          </div>
        </div>
      </header>

      <main className="px-6 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Morning Routine */}
        <Card 
          title="Morning Routine" 
          icon={Sun} 
          reminder={state.reminders.morning.time}
          onReminderChange={(t) => updateReminder('morning', t)}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono text-black/40 mb-3 ml-2">
              <Clock className="w-3 h-3" />
              {state.reminders.morning.time} AM - 8:00 AM
            </div>
            <Checkbox 
              checked={state.morningRoutine.meditation} 
              onChange={() => toggleMorning('meditation')} 
              label="Meditation" 
            />
            <Checkbox 
              checked={state.morningRoutine.exercise} 
              onChange={() => toggleMorning('exercise')} 
              label="Exercise" 
            />
          </div>
        </Card>

        {/* Reading Progress */}
        <Card 
          title="Reading Goal" 
          icon={BookOpen}
          reminder={state.reminders.reading.time}
          onReminderChange={(t) => updateReminder('reading', t)}
        >
          <div className="flex flex-col items-center justify-center py-4">
            <div className="text-5xl font-serif font-bold text-emerald-600 mb-2">
              {state.readingPages}
              <span className="text-xl text-black/20 ml-1">/ 5</span>
            </div>
            <div className="w-full h-2 bg-black/5 rounded-full mb-6 overflow-hidden">
              <div 
                className="h-full bg-emerald-500 transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, (state.readingPages / 5) * 100)}%` }}
              />
            </div>
            <p className="text-sm text-black/40 mb-6">Pages read today</p>
            <div className="flex gap-2 w-full">
              <button 
                onClick={() => updateState(s => ({ ...s, readingPages: Math.max(0, s.readingPages - 1) }))}
                className="flex-1 py-2 rounded-xl border border-black/10 hover:bg-black/5 transition-colors"
              >
                -1
              </button>
              <button 
                onClick={() => updateState(s => ({ ...s, readingPages: s.readingPages + 1 }))}
                className="flex-3 py-2 rounded-xl bg-black text-white hover:bg-black/80 transition-colors"
              >
                Add Page
              </button>
            </div>
          </div>
        </Card>

        {/* Vocabulary */}
        <Card 
          title="Daily Vocabulary" 
          icon={Languages} 
          className="md:col-span-2"
          reminder={state.reminders.vocab.time}
          onReminderChange={(t) => updateReminder('vocab', t)}
        >
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {state.vocab.map((v, i) => {
              const isCompleted = state.vocabCompleted.includes(v.word);
              return (
                <button 
                  key={i}
                  onClick={() => updateState(s => ({
                    ...s,
                    vocabCompleted: isCompleted 
                      ? s.vocabCompleted.filter(w => w !== v.word)
                      : [...s.vocabCompleted, v.word]
                  }))}
                  className={cn(
                    "p-4 rounded-2xl border transition-all text-left group",
                    isCompleted 
                      ? "bg-emerald-50 border-emerald-200" 
                      : "bg-white border-black/5 hover:border-black/20"
                  )}
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className={cn("font-bold text-lg", isCompleted && "text-emerald-700")}>{v.word}</span>
                    {isCompleted && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                  </div>
                  <p className="text-xs text-black/60 line-clamp-2 mb-2 group-hover:line-clamp-none transition-all">
                    {v.definition}
                  </p>
                  <p className="text-[10px] italic text-black/40 leading-tight">
                    "{v.example}"
                  </p>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Entrepreneurship */}
        <Card 
          title="Entrepreneurship Path" 
          icon={Rocket} 
          className="md:col-span-2"
          reminder={state.reminders.entrepreneurship.time}
          onReminderChange={(t) => updateReminder('entrepreneurship', t)}
        >
          {state.entrepreneurshipLesson && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-serif font-bold">{state.entrepreneurshipLesson.title}</h3>
                <span className="text-xs font-mono bg-black text-white px-2 py-1 rounded">STEP {state.entrepreneurshipStep}</span>
              </div>
              <div className="prose prose-sm max-w-none text-black/70">
                <Markdown>{state.entrepreneurshipLesson.content}</Markdown>
              </div>
              <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl">
                <p className="text-xs font-mono uppercase tracking-wider text-amber-700 mb-1">Action Item</p>
                <p className="text-sm font-medium text-amber-900">{state.entrepreneurshipLesson.actionItem}</p>
              </div>
              <button 
                onClick={nextLesson}
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-black text-white font-medium hover:bg-black/80 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Complete & Next Step"}
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </Card>

        {/* English Speaking */}
        <Card 
          title="English Speaking Practice" 
          icon={Languages}
          reminder={state.reminders.english.time}
          onReminderChange={(t) => updateReminder('english', t)}
        >
          {state.englishPrompt && (
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                <p className="text-xs font-mono text-blue-600 uppercase mb-1">Today's Topic</p>
                <p className="font-bold text-blue-900">{state.englishPrompt.topic}</p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-black/40 uppercase">Discussion Questions</p>
                <ul className="space-y-2">
                  {state.englishPrompt.questions.map((q, i) => (
                    <li key={i} className="text-sm text-black/70 flex gap-2">
                      <span className="text-black/20 font-mono">{i+1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-4 border-t border-black/5">
                <p className="text-xs font-semibold text-black/40 uppercase mb-2">Speaking Tips</p>
                <div className="flex flex-wrap gap-2">
                  {state.englishPrompt.tips.map((t, i) => (
                    <span key={i} className="text-[10px] bg-black/5 px-2 py-1 rounded-full text-black/60">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Day to Day Tasks */}
        <Card title="Daily Tasks" icon={CheckCircle2}>
          <div className="space-y-4">
            {notificationPermission !== 'granted' && 'Notification' in window && (
              <div className="space-y-2">
                <button 
                  onClick={requestPermission}
                  className="w-full py-3 px-4 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-xs font-medium flex items-center justify-center gap-2 hover:bg-amber-100 active:scale-[0.98] transition-all"
                >
                  <Sparkles className="w-3 h-3" />
                  Enable Notifications for Alarms
                </button>
                {/iPhone|iPad|iPod/.test(navigator.userAgent) && (
                  <p className="text-[10px] text-black/40 text-center px-4">
                    Note: On iOS, notifications require adding this app to your <b>Home Screen</b>.
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTask()}
                  placeholder="Add a task..."
                  className="flex-1 bg-black/5 border-none rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 transition-all outline-none"
                />
                <input 
                  type="time" 
                  value={newTaskTime}
                  onChange={(e) => setNewTaskTime(e.target.value)}
                  className="bg-black/5 border-none rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 transition-all outline-none"
                />
                <button 
                  onClick={addTask}
                  className="bg-black text-white p-3 rounded-xl hover:bg-black/80 active:scale-90 transition-all min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="space-y-1 max-h-[300px] overflow-y-auto pr-2">
              {state.tasks.length === 0 ? (
                <p className="text-center py-8 text-black/20 text-sm italic">No tasks for today yet.</p>
              ) : (
                state.tasks.map(task => (
                  <div key={task.id} className="flex items-center gap-2 group">
                    <div className="flex-1 flex items-center gap-2">
                      <Checkbox 
                        checked={task.completed} 
                        onChange={() => toggleTask(task.id)} 
                        label={task.text} 
                      />
                      {task.reminderTime && (
                        <span className="text-[10px] font-mono bg-black/5 px-1.5 py-0.5 rounded text-black/40 flex items-center gap-1">
                          <Clock className="w-2 h-2" />
                          {task.reminderTime}
                        </span>
                      )}
                    </div>
                    <button 
                      onClick={() => deleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 text-black/20 hover:text-red-500 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>

      </main>

      {/* Footer / Reset */}
      <footer className="max-w-4xl mx-auto px-6 mt-12 text-center">
        <button 
          onClick={() => {
            if (confirm("Reset today's progress and generate new content?")) {
              initNewDay();
            }
          }}
          className="text-xs font-mono text-black/20 hover:text-black/40 transition-colors flex items-center gap-2 mx-auto"
        >
          <RefreshCw className="w-3 h-3" />
          Reset & Refresh Content
        </button>
      </footer>
    </div>
  );
}
