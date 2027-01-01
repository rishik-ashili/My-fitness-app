# Lean & Chest Coach (Android)

Your trainer app as a native Android app. It has the same screens as the web version (Today, Workout, Explore, Food, Progress and Coach), plus a few things the web version couldn't do:

- **AI coach on Gemini.** It logs meals and weight, swaps exercises, sets working weights and answers questions. It also estimates calories from a typed meal.
- **Reminders.** Daily workout (skipped on rest days), weigh-in and food-log notifications at times you choose.
- **Rest timer.** It rings and vibrates when your rest is over, even with the screen off.
- **Home-screen widget.** It shows kcal left, protein, today's workout and exercises done, with a "+ Food" button.
- **Works offline.** The 100 exercise demos, how-to steps, the Archivo font and the plan are all inside the app. Only the AI coach needs the internet.
- **Private.** Logs stay in the app's own storage on your phone. Export and import a backup from Settings.
- **The coach sees everything you log.** Gemini can look up every meal, set and weigh-in, and your chat is saved between sessions.

## Progress: calendar and analytics

The Progress tab has four views.

- **Summary.** Workouts, week streak, this week against your plan, and a chart of duration, volume, reps, sets or workouts by week or month (tap a bar to read it). Below it: main exercises with their trend, newest records, and links to the monthly report, every exercise you've done and your all-time records.
- **Calendar.** Month, whole year or all years. A filled day is a workout; dots mark food and weight; letters are what's planned. Tap a day to see or log its workout, food and weight, or to change what's planned. Swipe to change month.
- **Muscles.** The 3D body coloured by how hard each muscle worked over 7 days, 4 weeks or 3 months, sets per muscle against the 10 to 20 a week that grows it, one muscle's last 8 weeks, and a balance chart against the period before.
- **Body.** Weight with the month-end forecast, 10 tape measurements with history, calories for 14 days, maintenance and deficit.

Open any workout to edit its sets, change its time, rename, repeat, share, save as a routine or delete it. Past days are read from the log itself, so changing your plan never changes your history. Hevy's leaderboards and feed are social features and are not here.

## A coach that can use the whole app

Ask in your own words and it does it: start, log, edit, finish or delete a workout on any date, build and organise routines, change the plan or one day, log food, weight and measurements, look through your history, analytics and records, open any screen, run timers and change settings. The chat button in the logger and on workout and report screens opens it over what you're doing.

- Every change has **Undo these changes** under the reply. Deleting a workout or routine asks you first.
- It can't read or change your Gemini key or GitHub token.
- Each round trip to Gemini counts against the daily limit in Settings (40 to start with). A question usually takes one or two, an action two or three.

## Suggestions

Short suggestions appear on the tab where they help: an unfinished or missed workout, lifts ready for more weight, stuck lifts and deload weeks, muscles short on sets, protein still to eat with foods that fit, eating too little, losing weight too fast, a weigh-in that's due, exercises worth adding in Explore, the picker and the routine editor. Each has one tap to act and a cross to hide it for a while. They are worked out on the phone from your log and use no AI calls.

## Workout tab: your own routines

- **Empty workout** opens a blank session; add exercises as you go.
- **New routine** builds one from scratch: title, exercises, sets with weight and reps (or seconds, or minutes), rest and a note for each exercise, warm-up sets, and a folder.
- **Folders** hold routines. Each routine's ⋯ menu can edit, duplicate, move, share, delete, or add it to your weekly plan as a day.
- **Programs** has 6 ready-made programs (push pull legs, upper and lower, full body, dumbbells only, home with no equipment, fat loss with chest focus) and 12 single routines. Save one and change anything.
- **Weekly plan** is the old Plan tab in full: your week, Days A to F, coach changes, undo, deload, warm-up and cool-down.
- After a workout, **Save this workout as a routine** keeps what you did. The coach can build routines too.
- The exercise picker has search, equipment and muscle filters, your recent exercises, several picks at once, and **Create** for your own exercise.

## Logged the right way

Every exercise has a log type: weight and reps (800), reps only (342), time (163), minutes (47), body weight with optional added kg (26), or weight and time (23). Planks and other holds ask for seconds and have a timer; they never ask for kilos. Change any of them from the exercise's ⋯ menu, **Change how it's logged**.

Main and helping muscles were set exercise by exercise with rules and hand corrections in `tools/audit/audit.py`. `tools/audit/finalize.py` writes them into the app's data.

Each exercise screen has three tabs you can swipe between: **Log**, **History** (chart, personal records and every session) and **How to** (steps, your own note, form videos).

## Hevy-style workout logging

The app now looks and flows like Hevy, on a true black theme with an azure accent (light mode kept).

- **Start workout** on Today opens a full-session screen: a sticky bar with **Duration · Volume · Sets** and a blue **Finish**, then every exercise as a card with a **SET · PREVIOUS · KG · REPS · ✓** table. Ticking a set turns the row green and starts the rest timer.
- **Previous** shows last session's set; tap it to copy those numbers in.
- **+ Add set** per exercise; tap a set number to mark it a warm-up or remove it.
- **+ Add exercise** opens a quick search over all 1,400 exercises and drops one into the session.
- Each exercise has a **⋯ menu** (details & 3D, replace, note, skip, remove), a **Rest** pill and a **Note** pill. Tap the exercise name to open its 3D/photo detail over the logger.
- **Finish** writes a session report; **Discard** clears the day's logged sets. A personal-best on any set still fires a celebration.
- **History**: finished workouts are on the Progress tab, in Summary and Calendar.

Everything from before is intact — the calorie bank, AI coach, food and recipes, voice logging, lock-screen card and widget, 3D demos, session dial and custom styles — just restyled to match. The old one-exercise-at-a-time view is still there when you tap into a single exercise.

## Built around what gets in the way at the gym

Surveys of gym-goers keep naming the same problems: no time, low energy, crowded gyms, not knowing what to do, logging that takes too long, and quitting after one bad week. Each feature below answers one of them.

- **Calorie bank.** Food over your target and exercises you skip, over the last 7 days, add up to one number. You can burn it off with a cardio finisher sized to the calories (added to today's workout), spread it over the next 3 to 5 days (never below 1,300 kcal), or let it go. Extra exercise counts against it. Eating under target is never banked.
- **Skip, Machine busy, Catch up.** Skip an exercise or move it to the end of today when the machine is taken. Skipped exercises are offered back the next day.
- **Missed a day?** Do it today, use a rest token (2 a month, the streak survives), or skip it. One missed day changes nothing; the aim is to never miss twice.
- **Shape today.** Tell the app the minutes you have, how you feel and where you are (gym, busy gym, home). It pairs exercises into supersets, trims accessory sets, then drops the least important moves, and swaps barbell or machine work for what's free. The plan itself stays as it is.
- **Workout styles.** Supersets, fat-burn circuit, EMOM, AMRAP, Tabata, drop sets and pyramids, plus your own with work, rest, rounds and intensity. Timed styles have an interval player.
- **Faster logging.** Last session's numbers beside the sets, Same as last time, a plate calculator for barbells, personal-best alerts and a session report you can share.
- **Food as minutes.** Each food shows how many minutes of incline walking (or cycling, rowing, stairs, skipping) it takes to burn.

## Voice, lock screen, widget and gestures

- **Voice logging** uses Android speech-to-text. Tap a mic, or use the widget, Quick Settings tile or launcher shortcut, and say "40 kilos 10 reps", "2 rotis and dal", "weight 71.5", "skip", "machine busy", "next" or "ask coach ...". Sets, weight and common foods are parsed on the phone; only unknown foods go to Gemini.
- **Lock screen card.** While you train, a notification shows the exercise, set and a rest countdown, with Set done, Skip and Voice buttons. It works with the app closed; actions are saved when you next open it.
- **Spoken cues** when rest ends ("Rest over. Incline press, set 2 of 3, 22.5 kilos") and for new personal bests. Turn them off in Settings.
- **Widget.** The main button logs the next set while a session is under way, a mic button starts voice logging, and the calorie bank shows next to calories. The widget can also be placed on the lock screen on phones and tablets that support lock-screen widgets.
- **Gestures.** Swipe the top or bottom bar of an exercise to move to the next one, swipe the session card to change day, swipe a set right to tick it (left to undo), long-press an exercise for Skip, Do it later and Swap, and pull a sheet down to close it.

The 3D demos were checked against each exercise's own setup (lying, kneeling, all fours, seated, standing, hanging). 147 that didn't match now show photos, and 106 that only loosely match open on photos first (`tools/fix3d.py`).

## Explore: every exercise, machine and stretch

A new **Explore** tab browses about 1,400 exercises by body part: Chest, Back, Shoulders, Biceps, Triceps, Legs, Glutes, Calves, Core, Cardio, Full body and Forearms.

- Each body part lists everything for it, grouped by **Machines, Cables, Dumbbells, Barbell, Kettlebell, Bodyweight and Bands**, with calories per 10 minutes worked out from each exercise's MET value and your weight. **Most calories** sorts by burn.
- Tap an exercise for its 3D demo, muscles worked, calories (per 10 min and for 3 sets with rest), how-to steps, and the **same move with other equipment**.
- Tap **+** to pick several, then add them to today's workout, save them as a new workout day, or add them to a day of your plan.
- **Stretches** lists every stretch and mobility drill by target area (neck, chest and shoulders, back, lower back, hips and glutes, groin, quads and hip flexors, hamstrings, calves and ankles, arms and wrists, core and sides). Each has a ▶ hold timer.

## 3D exercise demos

Each demo is a realistic 3D body moving through the exercise on a white stage, with the right equipment. The main muscles are red and the helping muscles a lighter red. You can drag to turn it, pause it, or switch to photos.

- 1,262 of the 1,401 exercises have a moving demo. 94 of those only show a similar movement, so they open on photos first and say so. The other 139 show the muscles they work on a standing figure.
- The body is the MakeHuman base mesh (CC0), reshaped and painted with a muscle map made for this app. Sources: `tools/body` and `tools/anim3d`.

## Timers, swaps and safer training

- **Timed sets** (planks, holds, stretches, warm-up moves) get a ▶ timer with a 3-2-1 start, a "switch sides" cue and a buzz at the end that ticks the set for you. Cardio gets a timer for its minutes. The screen stays on while it runs.
- **Machine taken?** Every exercise shows the same movement with other equipment (machine, cable, dumbbells, barbell, kettlebell, bodyweight, band). Swap for today only, or swap it in your plan.
- **Injuries or sore spots** (Settings): lower back, knees, shoulders, wrists. Exercises that often bother them get a warning and gentler swaps, and the coach plans around them.
- **Honest progression:** a set ticked without typing reps counts as the bottom of the range, so weight only goes up when you actually reach the top. If you're stuck at the same weight for 3 sessions, the app suggests taking about 10% off and building back up. Light weights go up by at most about 10%.
- **Deload week** (Workout → Weekly plan → Recovery): about half the sets at the same weights for 7 days. Suggested after about 5 weeks of training.

## Gemini models

**Settings → AI coach → Check connection** asks Gemini which models your key can use, tests them and picks working ones. If a model stops working (removed, not allowed on your key, or no free quota), the app switches to the next one by itself and tells you. Chat errors now show Gemini's own message instead of disappearing.

## Customise your plan

**Workout → Weekly plan** is a full editor:

- **Your week.** Tap any weekday to choose which workout (or rest) it gets.
- **Workouts.** Up to 6 days (A to F). Tap an exercise to change sets, reps, rest, weight or the form tip, move it, replace it or remove it. **Add exercise** searches 887 exercises (the original 100 have photos in the app; the rest load their photos online). You can also create your own.
- **Change your plan with the coach.** Pick focus muscles and ask in plain words ("design a new chest day", "make Day C fit in 60 minutes"). The coach edits the plan directly with the same tools.
- **Plan changes.** Every change, yours or the coach's, is listed with **Undo** and **Reset to original**. Logged workouts keep their history.
- **Warm-up and cool-down.** Every workout starts with a warm-up built from that day's muscles: 3 minutes of easy cardio, 3–4 moving stretches (photos included) and two lighter ramp-up sets of the first lift. It ends with a few held stretches for the muscles you worked. Rest days get an 8-minute mobility routine. Both can be switched off on the Plan tab.
- **Hard sets per week** shows the weekly volume per muscle, with your focus muscles highlighted.

Each workout day has its own plate colour (Day A red, B blue, C yellow, D green, E black, F white). Screens are plain black (or light grey in light mode), and motion is kept to moments that mean something: progress bars and the calorie ring fill from where they were, plates slide onto the barbell as you finish exercises, ticked sets pop, sheets slide up, and finishing a workout gets a short burst of plate-coloured confetti. Reduce-motion in Android settings turns the movement off.

## Food: Log, Explore, Cookbook

- **Log.** Type a meal ("2 roti, 1 katori dal, 150 g chicken"). The app matches it to its own food list first, with no AI call. Gemini is asked only about the parts it can't match, or when you tap "Not right? Ask AI instead".
- **Explore.** About 75 ingredients (per 100 g) and the Indian dishes (per serving), with calories, protein, carbs and fat. Filter by High protein (sorted by grams of protein per 100 kcal), Ingredients, Indian dishes or My foods. Tap one to pick an amount and log it. **Ask AI** looks up anything missing once and saves it to My foods, so it's free after that. Non-veg and egg items are hidden to match your diet setting.
- **Cookbook.** Tap the ingredients you have. The built-in recipe book (free) sorts by how many of them you have. **Suggest 3 recipes** asks Gemini for 3 high-protein recipes that use your ingredients and fit what's left of today's calories. When every ingredient is in the app's list, nutrition is worked out from the grams rather than trusted from the AI. Save the ones you like.

## Keeping AI use low

- Small jobs (food lookups, meal estimates, recipes, the daily note) go to the cheaper quick model, `gemini-3.5-flash-lite`. Only coach chats use the main model.
- Thinking is set to minimal or low, and every request has an output cap.
- Answers are cached for 45 days: the same meal text, food or ingredient set never costs a second call.
- The coach gets the last 10 messages and a compact summary, with empty days merged.
- **Daily AI limit** (Settings → AI coach, default 40 calls) stops calls for the day once reached. Settings shows today's calls and tokens. The daily coach note can be turned off.

## Cloud backup (free, to your own private GitHub repo)

1. Create a **private** repo (a public one works too, but then anyone can read your weight, food and coach chat), for example `fitness-data`, at https://github.com/new.
2. Make a fine-grained token at https://github.com/settings/personal-access-tokens/new.
   - Repository access: *Only select repositories*, then pick `fitness-data`.
   - Permissions: *Contents*, set to *Read and write*.
3. In the app, open **Settings → Cloud backup**, enter `your-name/fitness-data`, paste the token, then tap **Test** and **Save**.

The app then backs up on its own when you leave it (at most every 15 minutes, only if something changed). **Back up now** does it straight away.

- `backup/state.json` holds everything, and **Restore** uses it.
- `days/YYYY/MM/YYYY-MM-DD.json` is one readable record per day.
- `summary.csv` has one row per day and opens in Excel or Google Sheets.

Every backup is a commit, so GitHub keeps a dated history. The token and your Gemini key are encrypted on the phone with the Android Keystore and are never written to the backup. If a private repo fails with "not found", the token can't see it: edit the token and add that repo under *Repository access*.

## The coach's context

Every message to Gemini includes a summary of:

- your profile and targets
- today, with what's left to eat and which sets are done
- the last 14 days
- your recent best sets
- things you asked it to remember

It can also look up any day in the last year in full, or any single exercise's history. It saves lasting facts (injuries, preferences) to **Coach memory**, which you can review in Settings. Each day it writes a short coaching note on the Today screen.

## Your data and updates

- Everything you log (food, sets, weights, settings, coach chat) is saved in one file in the app's private storage on your phone. It is not synced to a server.
- **Updates keep your data.** Every build is signed with the same key (`app/debug.keystore`) and gets a higher version number, so a new APK installs over the old one and keeps everything.
- **Uninstalling deletes the data.** Export a backup first (Settings → Your data). Android's own Google backup may also restore it on a new phone if backup is on, but you would need to paste your Gemini key again.
- **Resources.** "Watch form videos on YouTube" on every exercise, and a Resources section under Workout → Weekly plan with lift tutorials, Indian food guides and the research sources.

## Where to paste your Gemini API key

Open the app, tap **Settings** at the top right, go to **AI coach (Gemini)**, paste your key and tap **Save** (or **Test key** to check it).

- The key is encrypted with a key held in the Android Keystore and never leaves your phone except to call Google's Gemini API.
- Get a key at https://aistudio.google.com/apikey.
- The model defaults to `gemini-3.8-flash`. You can type another one, such as `gemini-3.5-flash-lite`, which costs less.
- Don't put your key in this code or in any chat.

## Build the APK

### Option A: Android Studio (easiest)

1. Install Android Studio (Ladybug or newer).
2. Open this folder (File → Open → `LeanChestCoach`) and let Gradle sync.
3. Connect your phone with USB debugging on and press **Run**, or use **Build → Build App Bundle(s) / APK(s) → Build APK(s)**. The APK lands in `app/build/outputs/apk/`.

### Option B: GitHub, no Android Studio needed

1. Create a private GitHub repo and push this folder to it.
2. The workflow in `.github/workflows/build.yml` builds the APK on every push. You can also start it from the **Actions** tab with "Run workflow".
3. Open the finished run and download **LeanChestCoach-apk**. Unzip it and copy the APK to your phone.

### Install on the phone

Open the APK on your phone. If Android asks, allow "Install unknown apps" for your file manager or browser. The release build is signed with the debug key so it installs directly. For the Play Store, make your own keystore.

On first launch, allow notifications when asked. That happens when you save Settings on Android 13 and later.

## Add the widget

Long-press the home screen → Widgets → Lean & Chest Coach. Resize it and the layout changes:

- **Small:** calories left, today's session and protein, with **+ Food**.
- **Half page (4×3):** calories, protein, carbs and fat, the next exercise, this week's sessions (done, missed, today, upcoming) and buttons for **Start / Continue workout**, **+ Food** and **Weight**.
- **Full page (4×5 or larger):** everything above, plus today's exercise checklist, your weight trend and month-end forecast, the coach's note, and a **Coach** button.

Each button opens the app straight at that screen. The widget updates whenever you log something.

## Project layout

```
app/src/main/
  assets/www/            the app's screens (index.html), exercise data (exdb.json),
                         img/ (200 demo frames), fonts/ (Archivo)
  java/ai/leanchest/coach/
    MainActivity.java    WebView host: serves assets/www, handles back, files and screen insets
    Bridge.java          window.Native: storage, Gemini calls, reminders, rest timer, widget, backup
    Secrets.java         Keystore-encrypted API key
    Reminders.java       daily alarms and notification channels
    ReminderReceiver.java, BootReceiver.java
    CoachWidget.java     home-screen widget
    Plan.java            weekly rotation used by the widget and reminders
  res/                   widget layout, icons, theme
```

- No third-party libraries: only the Android framework (minSdk 26, targetSdk 35).
- Built with Android Gradle Plugin 8.7.3, Gradle 8.14.3 (wrapper included) and Java 17.

## Notes

- Calorie numbers are estimates. Workout burn comes from MET values in the 2024 Compendium of Physical Activities. Your targets are set in Settings (default 1,550 kcal and 145 g protein).
- If you lose more than about 1.2 kg a week for two weeks, your lifts drop, or you feel dizzy, raise your calories. For pain or a medical condition, see a doctor or physiotherapist.

## Credits

- Exercise metadata (MET values, movement patterns, aliases) from [MoveKit](https://movekit.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No MoveKit videos are included.
- 3D body: [MakeHuman / MPFB](https://github.com/makehumancommunity/mpfb2) base mesh, CC0 1.0.
- 3D rendering: [three.js](https://threejs.org) (MIT).

- Exercise photos and steps: Free Exercise DB (https://github.com/yuhonas/free-exercise-db), public domain (Unlicense).
- Archivo typeface: SIL Open Font License, licence in `assets/www/fonts/OFL-Archivo.txt`.
