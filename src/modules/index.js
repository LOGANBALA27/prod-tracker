// THE ONLY PLACE to register a new section.
// To add one: create a folder in src/modules, then add one line below.

// Active
import Tasks from './tasks/Tasks'
import Calendar from './calendar/Calendar'
import Plan from './plan/Plan'
import Reminders from './reminders/Reminders'
import Habits from './habits/Habits'
import Targets from './targets/Targets'
import Expenses from './expenses/Expenses'
import News from './news/News'

// Imported but currently hidden in the list below
import Notes from './notes/Notes'
import Flashcards from './flashcards/Flashcards'
import Playbook from './playbook/Playbook'
import Settings from './settings/Settings'

// Not imported yet
// import Today from './today/Today'
// import Goals from './goals/Goals'
// import Reflect from './reflect/Reflect'

export const modules = [
  // Plan your day
  { id: 'tasks', label: 'Tasks', icon: '✅', component: Tasks, wide: true },
  { id: 'plan', label: 'Plan', icon: '🧭', component: Plan, wide: true },
  { id: 'expenses', label: 'Expenses', icon: '💰', component: Expenses, wide: true },
  { id: 'calendar', label: 'Calendar', icon: '🗓️', component: Calendar, wide: true },
  { id: 'reminders', label: 'Reminders', icon: '📌', component: Reminders },

  // Track progress
  { id: 'habits', label: 'Habits', icon: '🔥', component: Habits },
  { id: 'targets', label: 'Targets', icon: '🏆', component: Targets, wide: true },

  // Read
  { id: 'news', label: 'News', icon: '📰', component: News, wide: true },

  // Hidden for now: remove the // to show one
  // { id: 'notes', label: 'Notes', icon: '📓', component: Notes, wide: true, desktopOnly: true },
  // { id: 'flashcards', label: 'Flashcards', icon: '🧠', component: Flashcards, wide: true, desktopOnly: true },
  // { id: 'playbook', label: 'Playbook', icon: '📖', component: Playbook },
  // { id: 'today', label: 'Today', icon: '☀️', component: Today },
  // { id: 'goals', label: 'Goals', icon: '🎯', component: Goals },
  // { id: 'reflect', label: 'Reflect', icon: '📝', component: Reflect },
  // { id: 'settings', label: 'Settings', icon: '⚙️', component: Settings, bottom: true },
]