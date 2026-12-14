const STORAGE_KEY = "remember_smart_home_v1";

const DEFAULT_DEVICES = {
  lights: { label: "Bedroom Lights", status: "OFF", active: false, meta: "Waiting for instruction or routine" },
  thermostat: { label: "Thermostat", status: "20°C", active: false, meta: "Eco baseline" },
  coffee: { label: "Coffee Maker", status: "IDLE", active: false, meta: "Standby mode" },
  lock: { label: "Front Door Lock", status: "UNLOCKED", active: false, meta: "Daytime state" }
};

function createInitialState() {
  return {
    day: 1,
    member: "Alex",
    occupied: true,
    devices: structuredClone(DEFAULT_DEVICES),
    habits: {}, // key: `${member}::${patternKey}`
    pendingSuggestionKey: null,
    logs: [
      {
        tag: "BOOT",
        text: "REMEMBER initialized. Listening for user habits & context...",
        kind: "system"
      }
    ]
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return { ...createInitialState(), ...parsed };
  } catch {
    return createInitialState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// DOM refs
const memberSelect = document.getElementById("memberSelect");
const occupancyBtn = document.getElementById("occupancyBtn");
const dayBadge = document.getElementById("dayBadge");
const nextDayBtn = document.getElementById("nextDayBtn");
const motionChip = document.getElementById("motionChip");
const commandForm = document.getElementById("commandForm");
const commandInput = document.getElementById("commandInput");
const proactiveBanner = document.getElementById("proactiveBanner");
const proactiveTitle = document.getElementById("proactiveTitle");
const proactiveMessage = document.getElementById("proactiveMessage");
const approveRoutineBtn = document.getElementById("approveRoutineBtn");
const dismissRoutineBtn = document.getElementById("dismissRoutineBtn");
const routinesList = document.getElementById("routinesList");
const routineCountBadge = document.getElementById("routineCountBadge");
const memoryLog = document.getElementById("memoryLog");
const memoryCountBadge = document.getElementById("memoryCountBadge");
const simulateDemoBtn = document.getElementById("simulateDemoBtn");
const resetDemoBtn = document.getElementById("resetDemoBtn");

function addLog(tag, text, kind = "system") {
  state.logs.unshift({ tag, text, kind });
  if (state.logs.length > 40) state.logs.pop();
}

function parseFreeTextCommand(text) {
  const lower = text.toLowerCase();
  const timeMatch = text.match(/(\d{1,2}(?::\d{2})?\s?(?:am|pm)?)/i);
  const time = timeMatch ? timeMatch[1].toUpperCase() : "07:00 AM";

  if (lower.includes("light")) {
    const off = lower.includes("off");
    return { device: "lights", action: off ? "off" : "on", time, label: text };
  }
  if (lower.includes("thermostat") || lower.includes("temp") || lower.includes("heat") || lower.includes("cool")) {
    const tempMatch = text.match(/(\d{2})\s?°?c?/i);
    const action = tempMatch ? `${tempMatch[1]}°C` : "22°C";
    return { device: "thermostat", action, time, label: text };
  }
  if (lower.includes("coffee") || lower.includes("brew")) {
    return { device: "coffee", action: "brewing", time, label: text };
  }
  if (lower.includes("lock") || lower.includes("door")) {
    const unlock = lower.includes("unlock");
    return { device: "lock", action: unlock ? "unlocked" : "locked", time, label: text };
  }

  return { device: "lights", action: "on", time, label: text };
}

function applyDeviceAction(deviceKey, action, sourceText) {
  const dev = state.devices[deviceKey];
  if (!dev) return;

  if (deviceKey === "lights") {
    const isOn = action === "on";
    dev.status = isOn ? "ON" : "OFF";
    dev.active = isOn;
  } else if (deviceKey === "thermostat") {
    dev.status = action.toUpperCase();
    dev.active = true;
  } else if (deviceKey === "coffee") {
    dev.status = action === "idle" ? "IDLE" : "BREWING";
    dev.active = action !== "idle";
  } else if (deviceKey === "lock") {
    const isLocked = action === "locked";
    dev.status = isLocked ? "LOCKED" : "UNLOCKED";
    dev.active = isLocked;
  }

  dev.meta = sourceText;
}

function recordCommand({ device, action, time, label }) {
  applyDeviceAction(device, action, `Last run by ${state.member} on Day ${state.day}`);

  const patternKey = `${device}:${action}:${time}`;
  const habitKey = `${state.member}::${patternKey}`;

  if (!state.habits[habitKey]) {
    state.habits[habitKey] = {
      key: habitKey,
      member: state.member,
      device,
      action,
      time,
      label,
      count: 0,
      status: "learning" // learning | suggested | approved | dismissed
    };
  }

  const habit = state.habits[habitKey];
  habit.count += 1;

  addLog(`DAY ${state.day}`, `${state.member} requested: "${label}" (${habit.count}/3)`, "system");

  if (habit.count >= 3 && habit.status === "learning") {
    habit.status = "suggested";
    state.pendingSuggestionKey = habitKey;
    if (state.day < 4) state.day = 4;
    addLog(
      `DAY ${state.day}`,
      `Pattern detected for ${state.member}: "${label}" repeated ${habit.count}x.`,
      "learned"
    );
  }

  saveState();
  render();
}

function advanceDay() {
  state.day += 1;

  const approvedForMember = Object.values(state.habits).filter(
    (h) => h.member === state.member && h.status === "approved"
  );

  if (approvedForMember.length === 0) {
    addLog(`DAY ${state.day}`, `New day started for ${state.member}. Observing habits...`, "system");
  } else {
    approvedForMember.forEach((habit) => {
      const requiresOccupancy = habit.device !== "lock";
      if (requiresOccupancy && !state.occupied) {
        addLog(
          `DAY ${state.day}`,
          `Skipped "${habit.label}" — Home is unoccupied (Context check).`,
          "blocked"
        );
      } else {
        applyDeviceAction(habit.device, habit.action, `Auto-executed at ${habit.time} (Day ${state.day})`);
        addLog(
          `DAY ${state.day}`,
          `Auto-ran "${habit.label}" for ${state.member} at ${habit.time}.`,
          "auto"
        );
      }
    });
  }

  saveState();
  render();
}

function getPhase() {
  const hasApproved = Object.values(state.habits).some((h) => h.status === "approved");
  if (state.day >= 5 || hasApproved) return "automation";
  if (state.day === 4 || state.pendingSuggestionKey) return "proactive";
  return "learning";
}

function render() {
  memberSelect.value = state.member;
  dayBadge.textContent = `DAY ${state.day}`;

  // Occupancy UI
  occupancyBtn.textContent = `OCCUPIED: ${state.occupied ? "YES" : "NO"}`;
  occupancyBtn.className = `brutal-btn ${state.occupied ? "btn-lime" : "btn-coral"}`;
  motionChip.textContent = `MOTION: ${state.occupied ? "HOME" : "AWAY"}`;
  motionChip.className = `sensor-chip ${state.occupied ? "active" : "away"}`;

  // Phase strip
  const currentPhase = getPhase();
  document.querySelectorAll(".phase-pill").forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.phase === currentPhase);
  });

  // Proactive banner
  const suggested = state.pendingSuggestionKey ? state.habits[state.pendingSuggestionKey] : null;
  if (suggested && suggested.status === "suggested") {
    proactiveBanner.classList.remove("hidden");
    proactiveTitle.textContent = `Automate "${suggested.label}" for ${suggested.member}?`;
    proactiveMessage.textContent =
      `I've noticed ${suggested.member} repeats "${suggested.label}" (${suggested.count} times). Would you like me to automate this routine?`;
  } else {
    proactiveBanner.classList.add("hidden");
  }

  // Devices
  Object.entries(state.devices).forEach(([key, dev]) => {
    const card = document.getElementById(`device-${key}`);
    const statusEl = document.getElementById(`status-${key}`);
    const metaEl = document.getElementById(`meta-${key}`);
    if (!card || !statusEl || !metaEl) return;

    card.classList.toggle("is-active", dev.active);
    statusEl.textContent = dev.status;
    statusEl.classList.toggle("off", !dev.active);
    metaEl.textContent = dev.meta;
  });

  // Routines
  const memberHabits = Object.values(state.habits).filter((h) => h.member === state.member);
  const activeCount = memberHabits.filter((h) => h.status === "approved").length;
  routineCountBadge.textContent = `${activeCount} ACTIVE`;

  if (memberHabits.length === 0) {
    routinesList.innerHTML = `
      <div class="empty-state">
        No routines observed for <strong>${state.member}</strong> yet. Repeat an action 3 times (or click <strong>Simulate 3 Mornings</strong>) to discover an unspoken habit.
      </div>
    `;
  } else {
    routinesList.innerHTML = memberHabits
      .map((h) => {
        const pct = Math.min(100, Math.round((h.count / 3) * 100));
        const badgeLabel =
          h.status === "approved"
            ? "AUTO ON"
            : h.status === "suggested"
              ? "READY TO APPROVE"
              : `LEARNING ${h.count}/3`;
        const badgeClass =
          h.status === "approved" ? "badge-lime" : h.status === "suggested" ? "badge-yellow" : "badge-blue";

        return `
          <div class="routine-item ${h.status === "approved" ? "approved" : ""}">
            <div class="routine-top">
              <span class="routine-title">${escapeHtml(h.label)}</span>
              <span class="badge ${badgeClass}">${badgeLabel}</span>
            </div>
            <div class="routine-meta">
              <span>MEMBER: ${escapeHtml(h.member)}</span>
              <span>TIME: ${escapeHtml(h.time)}</span>
              <span>CONFIDENCE: ${pct}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <div class="routine-actions">
              ${
                h.status === "approved"
                  ? `<button class="brutal-btn btn-white" data-run="${escapeAttr(h.key)}" type="button">TEST RUN NOW</button>
                     <button class="brutal-btn btn-coral" data-pause="${escapeAttr(h.key)}" type="button">PAUSE</button>`
                  : h.status === "suggested" || h.status === "dismissed"
                    ? `<button class="brutal-btn btn-lime" data-approve="${escapeAttr(h.key)}" type="button">APPROVE AUTO</button>`
                    : ""
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  // Memory log
  memoryCountBadge.textContent = `${state.logs.length} EVENTS`;
  memoryLog.innerHTML = state.logs
    .map(
      (entry) => `
      <li class="memory-item ${entry.kind}">
        <span class="mem-time">[${escapeHtml(entry.tag)}]</span>
        <span>${escapeHtml(entry.text)}</span>
      </li>
    `
    )
    .join("");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll("'", "&#39;");
}

// Event listeners
memberSelect.addEventListener("change", () => {
  state.member = memberSelect.value;
  addLog(`DAY ${state.day}`, `Switched active profile to ${state.member}.`, "system");
  saveState();
  render();
});

occupancyBtn.addEventListener("click", () => {
  state.occupied = !state.occupied;
  addLog(
    `CONTEXT`,
    `Home occupancy updated to ${state.occupied ? "OCCUPIED (Home)" : "EMPTY (Away)"}.`,
    "system"
  );
  saveState();
  render();
});

nextDayBtn.addEventListener("click", advanceDay);

commandForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const raw = commandInput.value.trim();
  if (!raw) return;
  commandInput.value = "";
  recordCommand(parseFreeTextCommand(raw));
});

document.querySelectorAll(".quick-cmd").forEach((btn) => {
  btn.addEventListener("click", () => {
    recordCommand({
      device: btn.dataset.device,
      action: btn.dataset.action,
      time: btn.dataset.time,
      label: btn.dataset.cmd
    });
  });
});

approveRoutineBtn.addEventListener("click", () => {
  if (!state.pendingSuggestionKey) return;
  const habit = state.habits[state.pendingSuggestionKey];
  if (habit) {
    habit.status = "approved";
    if (state.day < 5) state.day = 5;
    addLog(`DAY ${state.day}`, `Approved automation: "${habit.label}".`, "auto");
  }
  state.pendingSuggestionKey = null;
  saveState();
  render();
});

dismissRoutineBtn.addEventListener("click", () => {
  if (!state.pendingSuggestionKey) return;
  const habit = state.habits[state.pendingSuggestionKey];
  if (habit) {
    habit.status = "dismissed";
    addLog(`DAY ${state.day}`, `Snoozed suggestion for "${habit.label}".`, "system");
  }
  state.pendingSuggestionKey = null;
  saveState();
  render();
});

routinesList.addEventListener("click", (e) => {
  const target = e.target.closest("button");
  if (!target) return;

  if (target.dataset.approve) {
    const habit = state.habits[target.dataset.approve];
    if (habit) {
      habit.status = "approved";
      if (state.pendingSuggestionKey === habit.key) state.pendingSuggestionKey = null;
      if (state.day < 5) state.day = 5;
      addLog(`DAY ${state.day}`, `Approved automation: "${habit.label}".`, "auto");
      saveState();
      render();
    }
  } else if (target.dataset.pause) {
    const habit = state.habits[target.dataset.pause];
    if (habit) {
      habit.status = "dismissed";
      addLog(`DAY ${state.day}`, `Paused routine: "${habit.label}".`, "system");
      saveState();
      render();
    }
  } else if (target.dataset.run) {
    const habit = state.habits[target.dataset.run];
    if (habit) {
      if (habit.device !== "lock" && !state.occupied) {
        addLog(`CONTEXT`, `Blocked "${habit.label}" — Home is unoccupied.`, "blocked");
      } else {
        applyDeviceAction(habit.device, habit.action, `Context-verified run at ${habit.time}`);
        addLog(`AUTO`, `Executed "${habit.label}" (${habit.time}).`, "auto");
      }
      saveState();
      render();
    }
  }
});

simulateDemoBtn.addEventListener("click", () => {
  state = createInitialState();
  const cmd = {
    device: "lights",
    action: "on",
    time: "07:00 AM",
    label: "Turn on bedroom lights at 7 AM"
  };

  for (let d = 1; d <= 3; d += 1) {
    state.day = d;
    const habitKey = `${state.member}::${cmd.device}:${cmd.action}:${cmd.time}`;
    if (!state.habits[habitKey]) {
      state.habits[habitKey] = {
        key: habitKey,
        member: state.member,
        ...cmd,
        count: 0,
        status: "learning"
      };
    }
    state.habits[habitKey].count += 1;
    addLog(`DAY ${d}`, `${state.member} requested: "${cmd.label}" (${d}/3)`, "system");
  }

  const habitKey = `${state.member}::${cmd.device}:${cmd.action}:${cmd.time}`;
  state.day = 4;
  state.habits[habitKey].status = "suggested";
  state.pendingSuggestionKey = habitKey;
  applyDeviceAction("lights", "on", "Observed 3 mornings in a row");
  addLog(`DAY 4`, `Pattern detected! Asking ${state.member} to automate "${cmd.label}".`, "learned");

  saveState();
  render();
});

resetDemoBtn.addEventListener("click", () => {
  state = createInitialState();
  saveState();
  render();
});

render();
