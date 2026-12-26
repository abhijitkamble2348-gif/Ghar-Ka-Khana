const STORAGE_KEY = "ghar_ka_khana_genz_v1";
const BASE_FEE = 3000;
const SKIP_CREDIT = 50;
const GUEST_MEAL_PRICE = 80;
const OWNER_UPI_ID = "abhijitkamble2348-1@okicici"; // Replace with real UPI ID

const DEFAULT_STATE = {
  user: null,
  students: [], // Real registered students appear here
  menu: {
    breakfast: "Poha, Jalebi & Masala Chai",
    lunch: "Dal Tadka, Jeera Rice, Roti & Paneer Bhurji",
    dinner: "Chapati, Mix Veg, Curd & Gulab Jamun"
  },
  studentAttendance: { breakfast: true, lunch: true, dinner: true },
  guestMeals: 0,
  studentPaid: false,
  reminders: {},
  expenses: [
    { title: "Vegetables & Onions", amount: 850, date: "Today" },
    { title: "Milk & Curd", amount: 420, date: "Today" }
  ],
  poll: [
    { id: "biryani", label: "Paneer Biryani & Raita", votes: 14 },
    { id: "pavbhaji", label: "Butter Pav Bhaji", votes: 9 },
    { id: "chole", label: "Chole Bhature & Lassi", votes: 11 }
  ],
  userVotedPollId: null,
  announcement: {
    text: "Sunday special poll is live — vote in Menu tab!",
    time: "Today, 9:00 AM"
  },
  feedbacks: [
    {
      name: "Abhijit (Room 204)",
      vibe: "🔥 Fire",
      message: "Yesterday's dal tadka hit different! Less oil in dinner please.",
      time: "Yesterday",
      status: "open",
      reply: ""
    }
  ]
};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(saved);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      students: Array.isArray(parsed.students) ? parsed.students : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : structuredClone(DEFAULT_STATE.expenses),
      reminders: parsed.reminders && typeof parsed.reminders === "object" ? parsed.reminders : {}
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();
let selectedVibe = "🔥 Fire";

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast hidden";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => toast.classList.add("hidden"), 2500);
}

function getSkippedCount() {
  return Object.values(state.studentAttendance).filter((v) => !v).length;
}

function getNetBill() {
  return Math.max(0, BASE_FEE - getSkippedCount() * SKIP_CREDIT + state.guestMeals * GUEST_MEAL_PRICE);
}

function syncCurrentStudentToList() {
  if (!state.user || state.user.role !== "student") return;
  const student = state.students.find((s) => s.phone === state.user.phone);
  if (student) {
    student.name = state.user.name;
    student.room = state.user.room;
    student.skipped = getSkippedCount();
    student.guestMeals = state.guestMeals;
    student.paid = state.studentPaid;
  }
}

function requireAuth(expectedRole = null) {
  state = loadState();
  if (!state.user) {
    window.location.href = "index.html";
    return false;
  }
  if (expectedRole && state.user.role !== expectedRole) {
    window.location.href = state.user.role === "owner" ? "admin.html" : "menu.html";
    return false;
  }
  return true;
}

function logout() {
  state.user = null;
  saveState();
  window.location.href = "index.html";
}

function renderAnnouncementBanner() {
  const banner = document.getElementById("announcementBanner");
  if (!banner) return;
  if (state.announcement.text) {
    banner.classList.remove("hidden");
    document.getElementById("announcementText").textContent = state.announcement.text;
    document.getElementById("announcementTime").textContent = state.announcement.time;
  } else {
    banner.classList.add("hidden");
  }
}

/* ---------- IN-APP PAYMENT REMINDERS ---------- */
function sendInAppReminder(studentPhone, studentName, amount) {
  if (!state.reminders) state.reminders = {};
  state.reminders[studentPhone] = {
    message: `Hi ${studentName}, your mess bill of ₹${amount.toLocaleString("en-IN")} is pending. Please pay soon!`,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  saveState();
  showToast(`In-app reminder sent to ${studentName} 🔔`);
}

function renderPaymentReminderBanner() {
  const banner = document.getElementById("paymentReminderBanner");
  const textEl = document.getElementById("paymentReminderText");
  if (!banner || !textEl || !state.user || state.user.role !== "student") return;

  const myReminder = state.reminders && state.reminders[state.user.phone];
  if (!state.studentPaid && myReminder) {
    banner.classList.remove("hidden");
    textEl.textContent = `${myReminder.message} (${myReminder.time})`;
  } else {
    banner.classList.add("hidden");
  }
}

/* ---------- LOGIN ---------- */
let selectedRole = "student";
function setLoginRole(role) {
  selectedRole = role;
  document.getElementById("tabStudent").classList.toggle("active", role === "student");
  document.getElementById("tabOwner").classList.toggle("active", role === "owner");
  document.getElementById("roomField").classList.toggle("hidden", role === "owner");
}

function handleLogin(e) {
  e.preventDefault();
  const name = document.getElementById("loginName").value.trim();
  const phone = document.getElementById("loginPhone").value.trim();
  const room = document.getElementById("loginRoom").value.trim() || "Room 204";

  state.user = {
    name: name || (selectedRole === "owner" ? "Mess Owner" : "Student"),
    phone: phone || "8010186408",
    email: "",
    room: selectedRole === "owner" ? "Admin" : room,
    role: selectedRole
  };

  if (selectedRole === "student") {
    const existing = state.students.find((s) => s.phone === state.user.phone);
    if (!existing) {
      state.students.push({
        name: state.user.name,
        phone: state.user.phone,
        room: state.user.room,
        skipped: 0,
        guestMeals: 0,
        paid: false
      });
      state.studentAttendance = { breakfast: true, lunch: true, dinner: true };
      state.guestMeals = 0;
      state.studentPaid = false;
    } else {
      existing.name = state.user.name;
      existing.room = state.user.room;
      state.guestMeals = existing.guestMeals || 0;
      state.studentPaid = Boolean(existing.paid);
    }
  }

  saveState();
  window.location.href = selectedRole === "owner" ? "admin.html" : "menu.html";
}

/* ---------- CUTOFF TIMER ---------- */
function startCutoffTimer() {
  const timerEl = document.getElementById("cutoffTimer");
  const labelEl = document.getElementById("cutoffLabel");
  if (!timerEl || !labelEl) return;

  function tick() {
    const now = new Date();
    const cutoffs = [
      { label: "Breakfast skip closes", h: 7, m: 30 },
      { label: "Lunch skip closes", h: 11, m: 0 },
      { label: "Dinner skip closes", h: 18, m: 0 }
    ];
    let next = null;
    for (const c of cutoffs) {
      const target = new Date(now);
      target.setHours(c.h, c.m, 0, 0);
      if (target > now) { next = { target, label: c.label }; break; }
    }
    if (!next) {
      const target = new Date(now);
      target.setDate(target.getDate() + 1);
      target.setHours(7, 30, 0, 0);
      next = { target, label: "Tomorrow breakfast skip" };
    }
    const diff = Math.max(0, Math.floor((next.target - now) / 1000));
    const hh = String(Math.floor(diff / 3600)).padStart(2, "0");
    const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
    const ss = String(diff % 60).padStart(2, "0");
    timerEl.textContent = `${hh}:${mm}:${ss}`;
    labelEl.textContent = next.label;
  }
  tick();
  clearInterval(window._cutoffInt);
  window._cutoffInt = setInterval(tick, 1000);
}

/* ---------- 7-DAY WEEKLY MENU (menu.html) ---------- */
const WEEKLY_MENU = {
  Mon: { b: ["Poha & Chai", ["Veg", "Light"]], l: ["Dal Tadka, Roti, Rice & Aloo Gobi", ["Veg", "Jain Opt"]], d: ["Paneer Bhurji & Chapati", ["High Protein", "Veg"]] },
  Tue: { b: ["Idli Sambhar", ["Veg", "Light"]], l: ["Rajma Chawal & Salad", ["High Protein", "Veg"]], d: ["Mix Veg, Dal & Roti", ["Veg", "Low Oil"]] },
  Wed: { b: ["Upma & Chutney", ["Veg"]], l: ["Chole, Jeera Rice & Bhindi", ["Spicy", "High Protein"]], d: ["Egg/Paneer Curry & Rice", ["High Protein", "Spicy"]] },
  Thu: { b: ["Aloo Paratha & Curd", ["Veg"]], l: ["Kadhi Pakora & Rice", ["Veg", "Jain Opt"]], d: ["Matar Paneer & Roti", ["High Protein", "Veg"]] },
  Fri: { b: ["Masala Dosa", ["Veg"]], l: ["Veg Pulav & Raita", ["Veg", "Light"]], d: ["Dal Makhani & Naan", ["Veg"]] },
  Sat: { b: ["Sabudana Khichdi", ["Veg", "Jain Opt"]], l: ["Bhakri, Pithla & Rice", ["High Protein", "Veg"]], d: ["Fried Rice & Manchurian", ["Spicy", "Veg"]] },
  Sun: { b: ["Poori Bhaji", ["Veg"]], l: ["Special Paneer Biryani", ["High Protein", "Spicy"]], d: ["Light Khichdi & Kadhi", ["Veg", "Low Oil"]] }
};

let selectedDayKey = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];

function renderWeeklyMenu() {
  const tabs = document.getElementById("weeklyDayTabs");
  const preview = document.getElementById("weeklyMenuPreview");
  if (!tabs || !preview) return;

  const days = Object.keys(WEEKLY_MENU);
  tabs.innerHTML = days.map((d) =>
    `<button class="day-tab ${d === selectedDayKey ? "active" : ""}" onclick="selectWeeklyDay('${d}')">${d}</button>`
  ).join("");

  const data = WEEKLY_MENU[selectedDayKey];
  const makeTags = (arr) => arr.map((t) => {
    const cls = t.includes("Spicy") ? "spicy" : t.includes("Protein") ? "protein" : "";
    return `<span class="diet-tag ${cls}">${t}</span>`;
  }).join("");

  preview.innerHTML = `
    <div class="weekly-row"><strong>🍳 Breakfast</strong><p>${data.b[0]}</p><div class="tag-row">${makeTags(data.b[1])}</div></div>
    <div class="weekly-row"><strong>🍛 Lunch</strong><p>${data.l[0]}</p><div class="tag-row">${makeTags(data.l[1])}</div></div>
    <div class="weekly-row"><strong>🌙 Dinner</strong><p>${data.d[0]}</p><div class="tag-row">${makeTags(data.d[1])}</div></div>
  `;
}

function selectWeeklyDay(day) {
  selectedDayKey = day;
  renderWeeklyMenu();
}

/* ---------- MENU PAGE ---------- */
function initMenuPage() {
  if (!requireAuth("student")) return;
  renderAnnouncementBanner();
  renderPaymentReminderBanner();
  startCutoffTimer();

  document.getElementById("welcomeUser").textContent = `Hi, ${state.user.name} (${state.user.room})`;
  document.getElementById("todayDate").textContent = new Date().toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short"
  });

  const skipped = getSkippedCount();
  const saved = skipped * SKIP_CREDIT;
  document.getElementById("studentDeductionAmount").textContent = `₹${saved}`;
  document.getElementById("savingsFunText").textContent =
    saved >= 100 ? `${skipped} skipped • ~1 chai/snack run!` : `${skipped} meal${skipped === 1 ? "" : "s"} skipped`;
  document.getElementById("studentNetBill").textContent = `₹${getNetBill().toLocaleString("en-IN")}`;
  document.getElementById("guestCountDisplay").textContent = state.guestMeals;

  const meals = [
    { key: "breakfast", label: "🍳 Breakfast (8:00 AM - 9:30 AM)" },
    { key: "lunch", label: "🍛 Lunch (12:30 PM - 2:30 PM)" },
    { key: "dinner", label: "🌙 Dinner (7:30 PM - 9:30 PM)" }
  ];

  document.getElementById("studentMealList").innerHTML = meals.map((m) => {
    const eating = state.studentAttendance[m.key];
    return `
      <div class="meal-item">
        <div class="meal-info">
          <h4>${m.label}</h4>
          <p>${state.menu[m.key]}</p>
        </div>
        <button class="toggle-btn ${eating ? "eating" : "skipped"}" onclick="toggleMeal('${m.key}')">
          ${eating ? "Eating ✓" : "Skipped ✕"}
        </button>
      </div>
    `;
  }).join("");

  renderPoll();
  renderWeeklyMenu();
}

function toggleMeal(key) {
  state.studentAttendance[key] = !state.studentAttendance[key];
  syncCurrentStudentToList();
  saveState();
  initMenuPage();
  showToast(state.studentAttendance[key] ? `${key} opted in!` : `₹50 saved! Treat yourself later 💸`);
}

function updateGuestMeals(delta) {
  state.guestMeals = Math.max(0, state.guestMeals + delta);
  syncCurrentStudentToList();
  saveState();
  initMenuPage();
  showToast(delta > 0 ? "Friend meal added (+₹80)" : "Guest meal removed");
}

function renderPoll() {
  const totalVotes = state.poll.reduce((s, o) => s + o.votes, 0) || 1;
  document.getElementById("pollStatusPill").textContent = state.userVotedPollId ? "Voted ✓" : "Live";
  document.getElementById("studentPollList").innerHTML = state.poll.map((opt) => {
    const pct = Math.round((opt.votes / totalVotes) * 100);
    const voted = state.userVotedPollId === opt.id;
    return `
      <button class="poll-option ${voted ? "voted" : ""}" onclick="votePoll('${opt.id}')">
        <div class="poll-bar" style="width:${pct}%"></div>
        <span>${opt.label}</span>
        <span>${pct}%</span>
      </button>
    `;
  }).join("");
}

function votePoll(id) {
  if (state.userVotedPollId === id) return;
  if (state.userVotedPollId) {
    const prev = state.poll.find((o) => o.id === state.userVotedPollId);
    if (prev && prev.votes > 0) prev.votes -= 1;
  }
  const next = state.poll.find((o) => o.id === id);
  if (next) next.votes += 1;
  state.userVotedPollId = id;
  saveState();
  renderPoll();
  showToast("Vote locked in! 🗳️");
}

/* ---------- ATTENDANCE HEATMAP & TICKETS (billing.html) ---------- */
function renderHeatmap() {
  const grid = document.getElementById("attendanceHeatmap");
  if (!grid) return;

  const today = new Date().getDate();
  const history = {
    4:  { b: false, l: true,  d: true  },
    7:  { b: true,  l: false, d: true  },
    11: { b: false, l: false, d: false },
    17: { b: true,  l: true,  d: false },
    22: { b: false, l: false, d: true  }
  };

  let html = "";
  for (let d = 1; d <= 30; d++) {
    let cls = "upcoming";
    let label = `Day ${d}: Upcoming`;
    let badge = "";
    let clickData = "";

    if (d < today) {
      const rec = history[d] || { b: true, l: true, d: true };
      const ateCount = [rec.b, rec.l, rec.d].filter(Boolean).length;
      if (ateCount === 3) cls = "ate";
      else if (ateCount === 0) cls = "skip";
      else cls = "mixed";
      badge = `<small>${ateCount}/3</small>`;
      label = `Day ${d}: B ${rec.b ? "✓" : "✕"} • L ${rec.l ? "✓" : "✕"} • D ${rec.d ? "✓" : "✕"}`;
      clickData = `onclick="showToast('${label}')"`;
    } else if (d === today) {
      const rec = {
        b: state.studentAttendance.breakfast,
        l: state.studentAttendance.lunch,
        d: state.studentAttendance.dinner
      };
      const ateCount = [rec.b, rec.l, rec.d].filter(Boolean).length;
      if (ateCount === 3) cls = "ate";
      else if (ateCount === 0) cls = "skip";
      else cls = "mixed";
      badge = `<small>${ateCount}/3</small>`;
      label = `Today: B ${rec.b ? "✓" : "✕"} • L ${rec.l ? "✓" : "✕"} • D ${rec.d ? "✓" : "✕"}`;
      clickData = `onclick="showToast('${label}')"`;
    }

    html += `<div class="heat-cell ${cls}" title="${label}" ${clickData}>${d}${badge}</div>`;
  }
  grid.innerHTML = html;
}

function renderStudentTickets() {
  const el = document.getElementById("studentTicketList");
  if (!el) return;
  el.innerHTML = state.feedbacks.map((f) => {
    const status = f.status || "open";
    const statusLabel = status === "resolved" ? "Resolved" : status === "in-progress" ? "In Progress" : "Open";
    return `
      <div class="ticket-item">
        <div class="ticket-head">
          <strong>${f.vibe || "Feedback"} • ${f.time}</strong>
          <span class="status-pill ${status}">${statusLabel}</span>
        </div>
        <p>${f.message}</p>
        ${f.reply ? `<div class="ticket-reply"><strong>Kitchen Reply:</strong> ${f.reply}</div>` : ""}
      </div>
    `;
  }).join("");
}

/* ---------- BILLING PAGE ---------- */
function initBillingPage() {
  if (!requireAuth("student")) return;
  renderPaymentReminderBanner();

  const skipped = getSkippedCount();
  const deduction = skipped * SKIP_CREDIT;
  const guestAmt = state.guestMeals * GUEST_MEAL_PRICE;
  const netBill = getNetBill();

  document.getElementById("billSkipQty").textContent = skipped;
  document.getElementById("billDeduct").textContent = `-₹${deduction}`;
  document.getElementById("billGuestQty").textContent = state.guestMeals;
  document.getElementById("billGuestAmt").textContent = `+₹${guestAmt}`;
  document.getElementById("billTotal").textContent = `₹${netBill.toLocaleString("en-IN")}`;

  const upiBtn = document.getElementById("upiDeepLink");
  const upiUrl = `upi://pay?pa=${encodeURIComponent(OWNER_UPI_ID)}&pn=GharKaKhana&am=${netBill}&cu=INR`;
  upiBtn.href = upiUrl;

  upiBtn.onclick = function (e) {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobile) {
      e.preventDefault();
      navigator.clipboard.writeText(OWNER_UPI_ID).then(() => {
        showToast(`Desktop detected! UPI ID copied: ${OWNER_UPI_ID} 📋`);
      });
    }
  };

  const badge = document.getElementById("studentPayBadge");
  const payBtn = document.getElementById("payNowBtn");
  if (state.studentPaid) {
    badge.textContent = "Paid";
    badge.className = "badge paid";
    payBtn.disabled = true;
    payBtn.textContent = "Bill Paid ✓";
  } else {
    badge.textContent = "Pending";
    badge.className = "badge pending";
    payBtn.disabled = false;
    payBtn.textContent = "Mark as Paid (Demo)";
  }

  renderHeatmap();
  renderStudentTickets();
}

function payMonthlyBill() {
  if (state.studentPaid) return;
  state.studentPaid = true;
  syncCurrentStudentToList();
  if (state.reminders && state.user) {
    delete state.reminders[state.user.phone];
  }
  saveState();
  initBillingPage();
  showToast("Marked as Paid! Synced with Owner.");
}

function selectVibe(vibe) {
  selectedVibe = vibe;
  document.querySelectorAll(".vibe-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.textContent === vibe);
  });
}

function submitFeedback(e) {
  e.preventDefault();
  const input = document.getElementById("feedbackInput");
  state.feedbacks.unshift({
    name: `${state.user.name} (${state.user.room})`,
    vibe: selectedVibe,
    message: input.value.trim() || "Rated today's meal.",
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    status: "open",
    reply: ""
  });
  input.value = "";
  saveState();
  renderStudentTickets();
  showToast(`Sent ${selectedVibe} vibe check!`);
}

/* ---------- PROFILE ---------- */
function initProfilePage() {
  if (!requireAuth()) return;
  renderPaymentReminderBanner();
  document.getElementById("profileName").value = state.user.name;
  document.getElementById("profilePhone").value = state.user.phone || "";
  document.getElementById("profileEmail").value = state.user.email || "";
  document.getElementById("profileRoom").value = state.user.room || "";
  document.getElementById("profileRoleLabel").textContent =
    state.user.role === "owner" ? "Mess Owner Account" : "Student Account";

  const studentNav = document.getElementById("studentNav");
  const ownerNav = document.getElementById("ownerNav");
  const bottomNav = document.getElementById("studentBottomNav");
  if (studentNav && ownerNav) {
    studentNav.classList.toggle("hidden", state.user.role === "owner");
    ownerNav.classList.toggle("hidden", state.user.role !== "owner");
  }
  if (bottomNav) {
    bottomNav.classList.toggle("hidden", state.user.role === "owner");
  }
}

function saveProfile(e) {
  e.preventDefault();
  state.user.name = document.getElementById("profileName").value.trim();
  state.user.phone = document.getElementById("profilePhone").value.trim();
  state.user.email = document.getElementById("profileEmail").value.trim();
  state.user.room = document.getElementById("profileRoom").value.trim();
  syncCurrentStudentToList();
  saveState();
  showToast("Profile updated!");
}

/* ---------- EXPENSES & CSV (admin.html) ---------- */
function addExpense(e) {
  e.preventDefault();
  const title = document.getElementById("expenseTitle").value.trim();
  const amount = Number(document.getElementById("expenseAmount").value);
  if (!title || amount <= 0) return;
  state.expenses.unshift({ title, amount, date: new Date().toLocaleDateString("en-IN") });
  document.getElementById("expenseTitle").value = "";
  document.getElementById("expenseAmount").value = "";
  saveState();
  initAdminPage();
  showToast("Expense logged!");
}

function exportMonthlyCSV() {
  const rows = [
    ["Student", "Room", "Phone", "Skipped Meals", "Guest Meals", "Net Bill (INR)", "Status"],
    ...state.students.map((s) => {
      const bill = Math.max(0, BASE_FEE - (s.skipped || 0) * SKIP_CREDIT + (s.guestMeals || 0) * GUEST_MEAL_PRICE);
      return [s.name, s.room, s.phone, s.skipped || 0, s.guestMeals || 0, bill, s.paid ? "Paid" : "Pending"];
    })
  ];
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ghar-ka-khana-monthly-report.csv";
  a.click();
  showToast("CSV report downloaded! 📥");
}

function updateTicketStatus(index, status) {
  if (!state.feedbacks[index]) return;
  state.feedbacks[index].status = status;
  if (status === "resolved" && !state.feedbacks[index].reply) {
    state.feedbacks[index].reply = "Noted! We have updated the kitchen team.";
  }
  saveState();
  initAdminPage();
  showToast(`Ticket marked ${status}`);
}

/* ---------- ADMIN PAGE ---------- */
function initAdminPage() {
  if (!requireAuth("owner")) return;
  renderAnnouncementBanner();

  const totalReal = state.students.length;
  const totalGuests = state.students.reduce((sum, s) => sum + (s.guestMeals || 0), 0);

  document.getElementById("ownerBreakfastCount").textContent = totalReal;
  document.getElementById("ownerLunchCount").textContent = totalReal + totalGuests;
  document.getElementById("ownerGuestNote").textContent = `+${totalGuests} guest meal(s)`;
  document.getElementById("ownerDinnerCount").textContent = totalReal;

  document.getElementById("inputBreakfast").value = state.menu.breakfast;
  document.getElementById("inputLunch").value = state.menu.lunch;
  document.getElementById("inputDinner").value = state.menu.dinner;

  const tableEl = document.getElementById("ownerStudentTable");
  if (tableEl) {
    if (state.students.length === 0) {
      tableEl.innerHTML = `<tr><td colspan="4" class="muted" style="text-align:center;">No students registered yet. Log in as a student on index.html first!</td></tr>`;
    } else {
      tableEl.innerHTML = state.students.map((s) => {
        const bill = Math.max(0, BASE_FEE - (s.skipped || 0) * SKIP_CREDIT + (s.guestMeals || 0) * GUEST_MEAL_PRICE);
        const waPhone = s.phone.startsWith("91") ? s.phone : `91${s.phone}`;
        const waMsg = encodeURIComponent(`Hi ${s.name}, your Ghar Ka Khana mess bill of ₹${bill} is pending. Please pay soon!`);
        const action = s.paid
          ? `<span class="badge paid">Paid</span>`
          : `<div style="display:flex; gap:6px; align-items:center;">
               <button class="btn-remind-app" onclick="sendInAppReminder('${s.phone}', '${s.name}', ${bill})">In-App 🔔</button>
               <a class="btn-remind" target="_blank" href="https://wa.me/${waPhone}?text=${waMsg}">WA 📲</a>
             </div>`;
        return `<tr><td>${s.name} (${s.room})</td><td>${s.skipped || 0}</td><td>₹${bill.toLocaleString("en-IN")}</td><td>${action}</td></tr>`;
      }).join("");
    }
  }

  document.getElementById("ownerPollSummary").innerHTML = state.poll
    .map((o) => `<div><strong>${o.label}:</strong> ${o.votes} votes</div>`)
    .join("");

  const fbEl = document.getElementById("ownerFeedbackList");
  if (fbEl) {
    fbEl.innerHTML = state.feedbacks.map((f, i) => `
      <div class="feedback-item">
        <div class="feedback-meta"><strong>${f.name} • ${f.vibe || ""}</strong><span>${f.time}</span></div>
        <p>${f.message}</p>
        <div class="ticket-actions">
          <select class="status-select" onchange="updateTicketStatus(${i}, this.value)">
            <option value="open" ${(f.status || "open") === "open" ? "selected" : ""}>Open</option>
            <option value="in-progress" ${f.status === "in-progress" ? "selected" : ""}>In Progress</option>
            <option value="resolved" ${f.status === "resolved" ? "selected" : ""}>Resolved</option>
          </select>
        </div>
      </div>
    `).join("");
  }

  const totalExp = state.expenses.reduce((s, x) => s + x.amount, 0);
  const totalIncome = state.students.reduce(
    (s, st) => s + Math.max(0, BASE_FEE - (st.skipped || 0) * SKIP_CREDIT + (st.guestMeals || 0) * GUEST_MEAL_PRICE),
    0
  );
  const expEl = document.getElementById("ownerExpenseTotal");
  if (expEl) {
    document.getElementById("ownerIncomeTotal").textContent = `₹${totalIncome.toLocaleString("en-IN")}`;
    expEl.textContent = `₹${totalExp.toLocaleString("en-IN")}`;
    document.getElementById("ownerProfitTotal").textContent = `₹${(totalIncome - totalExp).toLocaleString("en-IN")}`;
    document.getElementById("ownerExpenseList").innerHTML = state.expenses
      .map((x) => `<div class="feedback-item"><div class="feedback-meta"><strong>${x.title}</strong><span>${x.date}</span></div><p class="text-red">−₹${x.amount.toLocaleString("en-IN")}</p></div>`)
      .join("");
  }
}

function saveMenu(e) {
  e.preventDefault();
  state.menu.breakfast = document.getElementById("inputBreakfast").value.trim();
  state.menu.lunch = document.getElementById("inputLunch").value.trim();
  state.menu.dinner = document.getElementById("inputDinner").value.trim();
  saveState();
  showToast("Today's menu published!");
}

function copyMenuForWhatsApp() {
  const msg = `🍛 *Ghar Ka Khana — Today's Menu*\n\n🍳 *Breakfast:* ${state.menu.breakfast}\n🍛 *Lunch:* ${state.menu.lunch}\n🌙 *Dinner:* ${state.menu.dinner}\n\n⏳ Mark skip/guest pass in the app before cutoff!`;
  navigator.clipboard.writeText(msg).then(() => showToast("Copied! Paste in WhatsApp group 📲"));
}

function postAnnouncement(e) {
  e.preventDefault();
  const text = document.getElementById("announcementInput").value.trim();
  if (!text) return;
  state.announcement = {
    text,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  };
  document.getElementById("announcementInput").value = "";
  saveState();
  initAdminPage();
  showToast("Announcement posted!");
}

function clearAnnouncement() {
  state.announcement = { text: "", time: "" };
  saveState();
  initAdminPage();
  showToast("Announcement cleared.");
}

function resetDemoData() {
  const currentUser = state.user;
  state = structuredClone(DEFAULT_STATE);
  state.user = currentUser;
  saveState();
  initAdminPage();
  showToast("Demo data reset.");
}
/* ---------- DARK / LIGHT THEME TOGGLE ---------- */
function applyTheme(theme) {
  const isLight = theme === "light";
  document.body.classList.toggle("light", isLight);
  document.querySelectorAll(".theme-btn, #themeToggleBtn").forEach((btn) => {
    btn.textContent = isLight ? "🌙" : "☀️";
  });
}

function toggleTheme() {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  localStorage.setItem("gkk_theme", next);
  applyTheme(next);
}

applyTheme(localStorage.getItem("gkk_theme") || "dark");

/* ---------- PWA REGISTRATION ---------- */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}