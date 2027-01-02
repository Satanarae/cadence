# Cadence

A private study planner: timetable, deadlines, and an automatic schedule that includes commute, meals, sleep and your own tasks. It learns how long things really take you.

- **No AI and no servers.** All logic is plain JavaScript (see *Code layout*), running on your device.
- **Your data** lives in your own *private* GitHub repo (see *Data repo layout*). This repo holds only the app code and contains no personal data.
- **Network traffic:** the app talks only to `api.github.com`, with your own token. It loads no fonts, analytics or CDNs.

## Setup (about 10 minutes, free GitHub plan)

### 1. App repo (public, code only)
1. On GitHub, create a new **public** repo, e.g. `cadence`.
2. Upload everything in this folder, keeping the `css/` and `js/` folders: drag the whole folder's contents into GitHub's *Add file → Upload files* page.
3. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch** → `main` / `(root)` → Save.
4. After a minute the app is live at `https://<your-username>.github.io/cadence/`.

### 2. Data repo (private)
1. Create a new **private** repo named `cadence-data`.
2. Upload the `data.json` from the separate data package. It contains your timetable from the USOS screenshot, which you confirm in the app on first run.

### 3. Token (one per you, reused on every device)
1. Go to GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Set **Repository access** to *Only select repositories* → `cadence-data`.
3. Set **Permissions → Repository permissions → Contents** to **Read and write**. Leave everything else at *No access*.
4. Set the expiration to 1 year, then copy the token (`github_pat_…`). Keep it in your password manager.

This token can only read and write that one private repo.

### 4. Open and install
- **PC / laptop (Chrome or Edge):** open the Pages URL, click the install icon in the address bar, then connect: username, `cadence-data`, token.
- **iPhone:** open the URL in **Safari** → Share → **Add to Home Screen**. Open it from the home screen and connect with the same three values.

All devices sync automatically: on open, every 90 s while open, and about 2 s after any change. Every sync is a commit in `cadence-data`, so the repo history is also your backup.

## Code layout
| File | What it does |
|---|---|
| `index.html` | Page skeleton; loads the files below in order |
| `css/app.css` | All styling, themes and phone layout |
| `js/core.js` | Helpers, constants, themes, local state |
| `js/sync.js` | GitHub sync (`data.json` + `subjects/*.json`) |
| `js/model.js` | Learned time estimates, habits, calendar model, scheduler |
| `js/views.js` | Calendar, task list, Plan / Tasks / Settings pages |
| `js/modals.js` | Dialogs, weekly/monthly check, first-run setup |
| `js/geo.js` | Optional GPS commute timing |
| `js/actions.js` | Buttons, timers, routing |
| `js/subjects.js` | Subject pages: predictions, tests & grades by part, materials (files, links) |
| `js/rewards.js` | Progress page: streaks, freezes, XP, quests, achievements, unlocks, you vs past you |
| `js/insights.js` | Work history and the Insights page (work vs time in the workspace) |
| `js/presence.js` | Entered / left the workspace, visit history |
| `js/pace.js` | Subject pace, "Caught up to date" and weekly keep-up sessions |
| `js/pomodoro.js` | Pomodoro timer and the focus screen (desk, laptop, cat) |
| `js/notify.js` | Desktop reminders and focus mode |
| `js/app.js` | Start-up |
| `sw.js` | Offline cache of the app files (never your data) |

## Data repo layout (`cadence-data`, private)
```
data.json                        timetable, tasks, requirements, routines, projects, settings,
                                 learned times, and one small record per finished work session
subjects/
  electronics-2.json             that subject's materials (files, links) and tests/grades by part
  electronics-2/files/…          PDFs, slides and other files you uploaded for it
  general.json, general/files/   links and files not tied to one subject (USOS, e-portal…)
  …
```
Subject files are created automatically the first time you add something to a subject. Each has a `readable` section, a plain list of materials and grades you can skim on GitHub, plus the `items` the app syncs. Add and remove things in the app, not on GitHub, so the two stay in step.

## How it works
- **Tasks page:** filter Open / Academic / Personal / Done and sort **By due date** or **By subject** (one group per subject with tasks, time left and overdue count; projects and personal last). The choice is remembered on each device.
- **Progress (rewards):** set a daily goal (tracked minutes). Hitting it keeps your streak; days off don't count against you. **Streak freezes** cover one missed day automatically: you earn one every 7 days of streak and can buy more with XP (hold up to 2). **XP and levels** come from every tracked minute, finished tasks, goal days and three **daily quests**. **Achievements** unlock focus-screen scenes (Sunrise, Rainy window at a 30-day streak, Snowfall, Library, Aurora), themes (Forest, Ember, Aurora), accent colours and cat cosmetics (string lights, bow tie, scarf). **You vs past you** races this week against last week, your best week and your average at the same point in the week, with a top-weeks table and personal records. It's all worked out from your recorded work, so every device agrees.
- **Keyboard:** Enter presses a window's main button (Save, Log it, Mark done…); in a multi-line note use Ctrl/Cmd+Enter. Esc or a click outside closes it, and it shakes instead if you have unsaved changes.
- **Monthly plan:** your weekly timetable with odd/even weeks (parzyste/nieparzyste), semester dates and breaks. Under **Odd and even weeks** you can switch single days or whole weeks to the other parity when the university calendar says so (e.g. Monday odd, Thursday even); the calendar then shows those days' classes. You're asked to review it at the start of each month, with a "weekly check" every Monday for cancellations and new deadlines.
- **Subjects:** requirements per subject, e.g. a lab report due before the next lab. Each one becomes a task with a deadline automatically.
- **Scheduler:** places study blocks into free time using earliest deadline first. It respects your daily study cap, block length and breaks, and keeps sleep, getting ready, meals, wind-down and commute fixed. It adds an extra trip home when a gap between classes is long enough.
- **Per-subject predictions:** time estimates for coursework are learned separately per requirement and per subject, so a slow subject never inflates the others. Each subject page shows your estimate, the current prediction, your real average and recent sessions.
- **Preferences:** give any requirement preferred days and a time of day, e.g. Analysis exercise prep on Wednesday evenings. They can be soft, with other days as a fallback, or "only on these days". Cadence also notices when you habitually work on something on the same weekday and offers to set it.
- **Pace & "Caught up to date":** each subject page shows everything you've put into it since the semester began, and the weekly average that adds up to (breaks and days off excluded). After cramming a subject you'd neglected, tap "Caught up to date". Enter how long the catch-up took (what you tracked this week is suggested, and untracked time gets added), and overdue items are marked as caught up without affecting your time estimates. Cadence then works out the steady weekly time that would have got you to the same place, and plans it every week from then on. The subject's own requirement work counts towards it, and the rest becomes "Keep up with …" sessions.
- **Workspace presence:** opening Cadence marks you as entered the workspace (with a short welcome showing your last visit), and closing the window completely leaves it. Minimised still counts as in. Visits from every device show as a thin strip on the calendar, as "In the workspace since…" above the task list, and in Insights, with the share of that time that became tracked work. If a device sleeps or the app is killed, the visit closes at its last minute.
- **Projects:** your own "subjects" with pillars (e.g. Signal & code · Foundation & paper · Build & log). Each pillar holds notes, links and files, and the project has its own deadlines, routines, a repository link and time tracking. Its notes and links are saved in `subjects/<project>.json` and its files in `subjects/<project>/files/`.
- **Daily routines:** fixed daily work such as a 30-minute sprint first thing in the day. That one takes the day's first free time and, if you haven't done it yet, floats forward like other work. Routines can also be last thing before wind-down, at a set time, or any time that day. Choose the days of the week. Each routine can be started, focused on or ticked off like a task, and builds a streak. Days it isn't planned (other weekdays, days off, holidays) still count: **Start** runs it today anyway, and **Log** records a session on any of the last 7 days. Those extra days add to the streak and never break it.
- **Breaks vs days off:** breaks cancel classes; days off plan nothing at all. "Add Polish public holidays" adds all 14 statutory holidays, including Christmas Eve since 2025.
- **Floating meals & "Just ate":** breakfast, lunch and dinner each have a window around their usual time. Until you log a meal, it moves forward to the next free slot once its planned time has passed, shown dashed as "not yet". "Just ate" in the top bar (it appears around mealtimes) logs the meal as just finished, fixes it in place, and the rest of the day replans. Tap a meal for "Ate then" with a time, or "Skipped". Cadence learns when you usually eat and shifts future meals towards that time.
- **Going home between classes:** gaps long enough for a round trip get a "Go home?" button in the calendar, for that day or every week. Gaps with at least the time set in Settings → Scheduling at home are planned as trips home automatically.
- **Tests & grades by part:** each test or grade belongs to a part of the course (Lecture, Class, Lab or Other) with its own weighted average, plus an overall one. Upcoming tests are marked on the calendar and get prep time scheduled, and the weekly check asks for missing results.
- **Materials:** one place per subject for files (PDFs, slides, documents, up to 25 MB each) and web pages, sorted into folders like Lectures, Labs or Course pages. Files are stored in your private data repo, open in the app on every device and stay cached for offline use. A General section holds links and files that aren't tied to a subject, and the search box on Subjects finds anything across all of them.
- **Work history:** finished sessions stay on the calendar with a check mark, placed when you really did them (from Start/End, logged time or "Already did it"). Time you spent in the workspace shows as a thin strip beside each day.
- **Insights:** a Stats tab with your work over 2 weeks to a semester. It shows a weekday × hour heatmap of when you work (or switch it to time in the workspace), work done against time in the workspace for each day, time per subject, recent visits, and what didn't work: overdue or late tasks, work that took much longer than planned, and skipped items.
- **Unsaved changes:** clicking outside a dialog you've edited, or pressing Escape, shakes it and shows "Careful, you have unsaved changes" with a Discard button, instead of closing it.
- **Updates:** every release has new file addresses and the app checks for a newer version whenever it opens or comes back to the screen, then offers a one-tap Reload. Settings → App version has Check for updates and Force reload.
- **Pomodoro & focus screen:** start from any task (Focus), from the calendar bar, or from a study block. Presets: 25/5, 30/5, 30/10, 40/10, 50/10 (each with a longer break every few rounds), 52/17, 90/20, or your own focus, break and long-break lengths. The focus screen shows a low-poly desk in your theme colours. During focus the laptop is open and a white cat wanders the desk; at break time the laptop closes and the cat curls up on it. Focus time is logged on the task and in Insights, other reminders are muted, if a task's timer is already running, the Pomodoro picks that task and keeps the time since you pressed Start; starting another task mid-focus switches the Pomodoro to it (time so far stays with the first task); a clock ticks through the last 5 seconds of every focus and break, a soft chime marks each phase, and the screen stays on. "Back to app" keeps the countdown in the top bar.
- **Focus mode:** while a task timer runs, every other desktop reminder is muted. You get a single "planned block finished" nudge for the task you're on.
- **Learning:** whenever you record a real duration (finishing a task, or tapping a commute or meal block and entering what it really took), a running average updates per category: commute, each meal, each requirement, each subject, each work type, and coursework vs personal. It fully applies after about 3 consistent observations, so a 30-minute commute that keeps taking 15 becomes 15 in all future plans. You can see and reset everything in Settings.
- **Start / End:** every task has a timer. Ending it logs the time, and finishing a task teaches the estimator. A running task is shown in the calendar and stays put while you work.
- **Pre-reports:** a requirement type due when a class starts, e.g. before each lab. You can start it a set number of days ahead or after the previous lab.
- **Appearance:** Black, Graphite, Midnight or Light theme, plus an accent colour (presets or custom). It syncs to all devices.
- **Desktop notifications:** "Start your SEP lab report", "Get ready to leave" (a set number of minutes before each trip to campus), "Time to leave", class starting, wind-down and a morning deadline summary. They work while the installed app is open or minimized. Turn them on per device in Settings. A study reminder has a "Start timer" button.
- **Location (optional):** GPS mode times trips between Home and Campus, but iOS only allows this while the app is open. Check-in buttons ("Leaving now" / "Arrived") work everywhere. Saved places go only to your private repo.

## Limits
- Notifications need the app open (it can be minimized). iPhone web apps can't track location or send reminders in the background.
- If the token expires, sync shows "Sync problem". Make a new token and reconnect in Settings.
