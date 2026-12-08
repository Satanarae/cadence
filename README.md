# Cadence

A private study planner: timetable, deadlines, and an automatic schedule that includes commute, meals, sleep and your own tasks. It learns how long things really take you.

- **No AI and no servers.** All logic is plain JavaScript in `index.html`, running on your device.
- **Your data** lives in your own *private* GitHub repo as one `data.json` file. This repo holds only the app code and contains no personal data.
- **Network traffic:** the app talks only to `api.github.com`, with your own token. It loads no fonts, analytics or CDNs.

## Setup (about 10 minutes, free GitHub plan)

### 1. App repo (public, code only)
1. On GitHub, create a new **public** repo, e.g. `cadence`.
2. Upload everything in this folder: `index.html`, `sw.js`, `manifest.webmanifest`, the icons and this README.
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

## How it works
- **Monthly plan:** your weekly timetable with odd/even weeks (parzyste/nieparzyste), semester dates and breaks. You're asked to review it at the start of each month, with a "weekly check" every Monday for cancellations and new deadlines.
- **Subjects:** requirements per subject, e.g. a lab report due before the next lab. Each one becomes a task with a deadline automatically.
- **Scheduler:** places study blocks into free time using earliest deadline first. It respects your daily study cap, block length and breaks, and keeps sleep, getting ready, meals, wind-down and commute fixed. It adds an extra trip home when a gap between classes is long enough.
- **Learning:** whenever you record a real duration (finishing a task, or tapping a commute or meal block and entering what it really took), a running average updates per category: commute, each meal, each requirement, each subject, each work type, and coursework vs personal. It fully applies after about 3 consistent observations, so a 30-minute commute that keeps taking 15 becomes 15 in all future plans. You can see and reset everything in Settings.
- **Start / End:** every task has a timer. Ending it logs the time, and finishing a task teaches the estimator. A running task is shown in the calendar and stays put while you work.
- **Pre-reports:** a requirement type due when a class starts, e.g. before each lab. You can start it a set number of days ahead or after the previous lab.
- **Appearance:** Black, Graphite, Midnight or Light theme, plus an accent colour (presets or custom). It syncs to all devices.
- **Desktop notifications:** "Start your SEP lab report", "Get ready to leave" (a set number of minutes before each trip to campus), "Time to leave", class starting, wind-down and a morning deadline summary. They work while the installed app is open or minimized. Turn them on per device in Settings. A study reminder has a "Start timer" button.
- **Location (optional):** GPS mode times trips between Home and Campus, but iOS only allows this while the app is open. Check-in buttons ("Leaving now" / "Arrived") work everywhere. Saved places go only to your private repo.

## Limits
- Notifications need the app open (it can be minimized). iPhone web apps can't track location or send reminders in the background.
- If the token expires, sync shows "Sync problem". Make a new token and reconnect in Settings.
