# REMEMBER — A Memory-Driven AI Smart Home Assistant

> **Your home remembers, learns and acts before you ask.**

REMEMBER is a concept prototype for an AI-powered smart home assistant with persistent memory and behavioural learning. Instead of forcing users to manually configure every rule, REMEMBER observes repeated everyday instructions, detects patterns, proactively suggests automations, and executes approved routines with context awareness.

---

## The Problem

Today's smart home assistants are largely command-driven: users repeat the same instructions daily, configure routines manually, and juggle separate device apps.

REMEMBER flips that model—**other systems remember the routines users configure; REMEMBER discovers the routines users never explicitly configured.**

---

## Core Capabilities (Concept)

1. **Persistent Memory** — Remembers previous instructions, household member preferences, and interactions.
2. **Habit Recognition** — Detects recurring activities based on frequency, timing, and context.
3. **Proactive Suggestions** — Asks users whether repeated actions should become automated.
4. **Intelligent Automation** — Executes approved routines automatically.
5. **Adaptive Learning** — Updates routines as habits evolve.
6. **Context Awareness** — Checks home occupancy and schedule context before running comfort routines.

### Role of the Smartphone Gateway

The phone acts as the primary interface and intelligence gateway—combining microphone input, optional camera/motion/location context, on-device AI intent handling, persistent storage, and proactive approval notifications—communicating with devices over bridges such as Home Assistant and MQTT.

---

## What's in This Prototype

This repository is a lightweight **Neo-Brutalist** interactive frontend prototype demonstrating the core REMEMBER user journey:

- **Household & Context Controls** — Switch between household members (`Alex`, `Maya`, `Elena`), toggle home occupancy (`OCCUPIED: YES / NO`), and step through days (`+1 DAY`).
- **3-Phase Journey Tracker** — Highlights `Day 1–3 Learning Phase`, `Day 4 Proactive Phase`, and `Day 5+ Automation Phase`.
- **Phone Gateway Console** — Issue custom voice/text commands or quick-action prompts (`Bedroom Lights`, `Thermostat`, `Coffee Maker`, `Front Door Lock`).
- **Habit Detection & Proactive Prompt** — Repeating an action 3 times surfaces a phone notification asking to approve the routine.
- **Context-Aware Execution** — Comfort automations run when stepping to the next day only if the home is occupied; otherwise, the Persistent Memory Log records why the run was skipped.
- **Local Persistence** — Saves state in browser `localStorage` (`remember_smart_home_v1`) with a `RESET` button to restart the demo.

---

## Project Structure

```text
REMEMBER/
├── index.html   # Layout, journey phases, phone gateway, devices & logs
├── styles.css   # Neo-Brutalist UI design system
├── app.js       # Habit tracking, pattern detection & day simulation logic
└── README.md    # Project overview and usage guide
```

---

## How to Run

No build step or dependencies are required.

### Option 1: Local HTTP Server
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

### Option 2: Open Directly
- **Command Prompt (cmd):**
  ```cmd
  start index.html
  ```
- **PowerShell:**
  ```powershell
  Start-Process index.html
  ```

---

## Quick Demo Walkthrough

1. Click **`⚡ DEMO: SIMULATE 3 MORNINGS`** (or click **`💡 Bedroom Lights @ 7 AM`** three times).
2. On **Day 4**, the yellow **Proactive Notification** banner appears asking to automate the morning light routine.
3. Click **`APPROVE ROUTINE`** to move into **Day 5 (Automation Phase)**.
4. Click **`+1 DAY`** to see the approved routine execute automatically.
5. Toggle **`OCCUPIED: YES`** to **`OCCUPIED: NO`** and click **`+1 DAY`** again to see context awareness skip the comfort routine in the **Persistent Memory Log**.
