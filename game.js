const STORAGE_KEY = "budgetQuestState";
const DAY_MS = 24 * 60 * 60 * 1000;

const $ = (selector) => document.querySelector(selector);

const elements = {
  resetButton: $("#resetButton"),
  heroMessage: $("#heroMessage"),
  readyMoney: $("#readyMoney"),
  upcomingMoney: $("#upcomingMoney"),
  questLevel: $("#questLevel"),
  badgeCount: $("#badgeCount"),
  rankTitle: $("#rankTitle"),
  rankHint: $("#rankHint"),
  playerToken: $("#playerToken"),
  goalTitle: $("#goalTitle"),
  goalHint: $("#goalHint"),
  goalMeter: $("#goalMeter"),
  goalProgress: $("#goalProgress"),
  rewardArcade: $("#rewardArcade"),
  arcadeTitle: $("#arcadeTitle"),
  arcadeHint: $("#arcadeHint"),
  miniScore: $("#miniScore"),
  miniTime: $("#miniTime"),
  miniGameArea: $("#miniGameArea"),
  miniGameMessage: $("#miniGameMessage"),
  startMiniGame: $("#startMiniGame"),
  timeline: $("#timeline"),
  budgetMessage: $("#budgetMessage"),
  badgeShelf: $("#badgeShelf"),
  miniQuests: $("#miniQuests"),
  dailyChallenge: $("#dailyChallenge"),
  toast: $("#toast"),
  budgetForm: $("#budgetForm"),
  itemName: $("#itemName"),
  itemAmount: $("#itemAmount"),
  itemType: $("#itemType"),
  itemDate: $("#itemDate"),
  goalForm: $("#goalForm"),
  goalName: $("#goalName"),
  goalAmount: $("#goalAmount")
};

const ranks = [
  { name: "Rookie Saver", min: 0 },
  { name: "Coin Collector", min: 60 },
  { name: "Budget Ranger", min: 140 },
  { name: "Surprise Dodger", min: 240 },
  { name: "Goal Champion", min: 380 }
];

const badgeRules = [
  { id: "first-move", name: "First Move", test: () => state.items.length > 0 },
  { id: "money-in", name: "Cash Catch", test: () => state.items.some((item) => item.type === "income") },
  { id: "future-cost", name: "Future Scout", test: () => state.items.some((item) => item.type === "expense" && dayNumber(item.date) > dayNumber(dateOffset(0))) },
  { id: "goal-set", name: "Goal Builder", test: () => state.goalName !== "New headphones" || Number(state.goalAmount) !== 50 },
  { id: "shield", name: "Shield Ready", test: () => totals().ready >= totals().upcoming && totals().upcoming > 0 },
  { id: "arcade", name: "Arcade Win", test: () => Number(state.arcadeWins || 0) > 0 }
];

const presets = {
  allowance: { name: "Allowance", amount: 10, type: "income", days: 0 },
  treat: { name: "Fun treat", amount: 3, type: "expense", days: 0 },
  surprise: { name: "Future fun plan", amount: 8, type: "expense", days: 3 }
};

function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const starterItems = [
  { id: "allowance", name: "Weekly allowance", amount: 12, type: "income", date: dateOffset(0) },
  { id: "movie", name: "Movie with friends", amount: 8, type: "expense", date: dateOffset(2) },
  { id: "snack", name: "Friday snack", amount: 4, type: "expense", date: dateOffset(5) }
];

function defaultState() {
  return {
    goalName: "New headphones",
    goalAmount: 50,
    xp: 0,
    moves: 0,
    arcadeWins: 0,
    highScore: 0,
    lastBadgeIds: [],
    items: starterItems.map((item) => ({ ...item }))
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? { ...defaultState(), ...saved } : defaultState();
  } catch {
    return defaultState();
  }
}

let state = loadState();
let miniGame = {
  active: false,
  score: 0,
  time: 20,
  spawnTimer: null,
  clockTimer: null
};

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2
  }).format(value);
}

function dayNumber(dateKey) {
  return Math.floor(new Date(`${dateKey}T00:00:00`).getTime() / DAY_MS);
}

function totals() {
  const today = dayNumber(dateOffset(0));
  const upcomingLimit = today + 7;
  let income = 0;
  let expenses = 0;
  let upcoming = 0;

  state.items.forEach((item) => {
    if (item.type === "income") {
      income += item.amount;
      return;
    }

    expenses += item.amount;
    const itemDay = dayNumber(item.date);
    if (itemDay >= today && itemDay <= upcomingLimit) {
      upcoming += item.amount;
    }
  });

  return { income, expenses, ready: income - expenses, upcoming };
}

function addXp(points, reason) {
  state.xp = Number(state.xp || 0) + points;
  state.moves = Number(state.moves || 0) + 1;
  showToast(`+${points} XP: ${reason}`);
}

function currentRank() {
  return [...ranks].reverse().find((rank) => Number(state.xp || 0) >= rank.min) || ranks[0];
}

function levelNumber() {
  return ranks.findIndex((rank) => rank.name === currentRank().name) + 1;
}

function unlockedBadges() {
  return badgeRules.filter((badge) => badge.test());
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => elements.toast.classList.remove("show"), 1800);
}

function renderSummary() {
  const total = totals();
  const badges = unlockedBadges();
  elements.readyMoney.textContent = money(total.ready);
  elements.upcomingMoney.textContent = money(total.upcoming);
  elements.questLevel.textContent = levelNumber();
  elements.badgeCount.textContent = badges.length;

  if (total.ready < 0) {
    elements.heroMessage.textContent = "Your planned spending is higher than your money. Try changing the plan.";
  } else if (total.upcoming > total.ready) {
    elements.heroMessage.textContent = "A coming cost is bigger than your ready money. You found it early.";
  } else {
    elements.heroMessage.textContent = "Add money in, plan money out, and watch your savings quest grow.";
  }
}

function renderBoard() {
  const total = totals();
  const rank = currentRank();
  const nextRank = ranks.find((next) => next.min > Number(state.xp || 0));
  const step = Math.min(4, Math.floor((Number(state.xp || 0) / 100) % 5));
  const shield = total.ready >= total.upcoming && total.upcoming > 0 ? "shield is charged" : "shield needs a plan";

  elements.rankTitle.textContent = rank.name;
  elements.rankHint.textContent = nextRank
    ? `${nextRank.min - Number(state.xp || 0)} XP until ${nextRank.name}. Your ${shield}.`
    : `Max rank reached. Your ${shield}.`;
  elements.playerToken.style.left = `${step * 25}%`;

  document.querySelectorAll(".path-step").forEach((stepElement, index) => {
    stepElement.classList.toggle("active", index <= step);
  });
}

function renderGoal() {
  const saved = Math.max(totals().ready, 0);
  const goalAmount = Math.max(Number(state.goalAmount), 1);
  const percent = Math.min(100, Math.round((saved / goalAmount) * 100));
  const left = Math.max(goalAmount - saved, 0);

  elements.goalTitle.textContent = state.goalName;
  elements.goalHint.textContent = left ? `${money(left)} left until this reward is unlocked.` : "Goal reached. Nice work.";
  elements.goalMeter.style.width = `${percent}%`;
  elements.goalProgress.textContent = `${money(saved)} / ${money(goalAmount)} saved`;
}

function goalIsUnlocked() {
  return Math.max(totals().ready, 0) >= Math.max(Number(state.goalAmount), 1);
}

function renderArcade() {
  const unlocked = goalIsUnlocked();
  elements.rewardArcade.classList.toggle("locked", !unlocked);
  elements.miniGameArea.classList.toggle("unlocked", unlocked);
  elements.startMiniGame.disabled = !unlocked || miniGame.active;
  elements.miniScore.textContent = miniGame.score;
  elements.miniTime.textContent = miniGame.time;

  if (!unlocked) {
    const left = Math.max(Number(state.goalAmount) - Math.max(totals().ready, 0), 0);
    elements.arcadeTitle.textContent = "Locked until your goal is saved.";
    elements.arcadeHint.textContent = `${money(left)} more unlocks Coin Catch.`;
    elements.miniGameMessage.textContent = "Save up for your goal to play.";
    return;
  }

  elements.arcadeTitle.textContent = "Coin Catch unlocked.";
  elements.arcadeHint.textContent = `Play after reaching ${state.goalName}. High score: ${state.highScore || 0}.`;
  if (!miniGame.active) {
    elements.miniGameMessage.textContent = "Catch yellow coins. Avoid red surprise costs.";
  }
}

function sortedItems() {
  return [...state.items].sort((a, b) => a.date.localeCompare(b.date));
}

function itemLabel(item) {
  const gap = dayNumber(item.date) - dayNumber(dateOffset(0));
  if (gap === 0) return "Today";
  if (gap === 1) return "Tomorrow";
  if (gap > 1) return `In ${gap} days`;
  return `${Math.abs(gap)} days ago`;
}

function removeItem(id) {
  state.items = state.items.filter((item) => item.id !== id);
  saveState();
  render();
}

function renderTimeline() {
  elements.timeline.innerHTML = "";

  if (!state.items.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No budget items yet. Add one to start the map.";
    elements.timeline.appendChild(empty);
    return;
  }

  sortedItems().forEach((item) => {
    const row = document.createElement("article");
    row.className = `timeline-item ${item.type}`;

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = item.type === "income" ? "+" : "-";

    const text = document.createElement("div");
    const title = document.createElement("h3");
    const date = document.createElement("p");
    title.textContent = item.name;
    date.textContent = `${itemLabel(item)} - ${item.date}`;
    text.append(title, date);

    const amount = document.createElement("strong");
    amount.textContent = `${item.type === "income" ? "+" : "-"}${money(item.amount)}`;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "x";
    remove.title = `Remove ${item.name}`;
    remove.setAttribute("aria-label", `Remove ${item.name}`);
    remove.addEventListener("click", () => removeItem(item.id));

    row.append(badge, text, amount, remove);
    elements.timeline.appendChild(row);
  });
}

function renderBadges() {
  const badges = unlockedBadges();
  elements.badgeShelf.innerHTML = "";

  badgeRules.forEach((badge) => {
    const tile = document.createElement("article");
    const unlocked = badges.some((earned) => earned.id === badge.id);
    tile.className = `badge-tile ${unlocked ? "unlocked" : ""}`;
    tile.textContent = unlocked ? badge.name : "Locked";
    elements.badgeShelf.appendChild(tile);
  });

  elements.miniQuests.querySelector('[data-quest="income"]').classList.toggle("done", state.items.some((item) => item.type === "income"));
  elements.miniQuests.querySelector('[data-quest="future"]').classList.toggle("done", state.items.some((item) => item.type === "expense" && dayNumber(item.date) > dayNumber(dateOffset(0))));
  elements.miniQuests.querySelector('[data-quest="goal"]').classList.toggle("done", state.goalName !== "New headphones" || Number(state.goalAmount) !== 50);
}

function checkNewBadges() {
  const badges = unlockedBadges();
  const oldIds = state.lastBadgeIds || [];
  const fresh = badges.find((badge) => !oldIds.includes(badge.id));
  state.lastBadgeIds = badges.map((badge) => badge.id);
  if (fresh) showToast(`Badge unlocked: ${fresh.name}`);
}

function renderMessage() {
  const total = totals();
  const today = dayNumber(dateOffset(0));
  const nextExpense = sortedItems().find((item) => item.type === "expense" && dayNumber(item.date) >= today);

  if (!state.items.length) {
    elements.budgetMessage.textContent = "Add money in or out to begin your quest.";
  } else if (total.ready < 0) {
    elements.budgetMessage.textContent = "Alert: planned spending is higher than your money in.";
  } else if (nextExpense) {
    elements.budgetMessage.textContent = `Next up: ${nextExpense.name} for ${money(nextExpense.amount)} ${itemLabel(nextExpense).toLowerCase()}.`;
  } else {
    elements.budgetMessage.textContent = "No upcoming spending. Your surprise shield is calm.";
  }
}

function render() {
  checkNewBadges();
  renderSummary();
  renderBoard();
  renderGoal();
  renderArcade();
  renderTimeline();
  renderBadges();
  renderMessage();
  saveState();
}

function addBudgetItem(item, xpReason = "budget move") {
  state.items.push({
    id: `item-${Date.now()}`,
    ...item
  });
  addXp(item.type === "income" ? 25 : 30, xpReason);
  render();
}

elements.budgetForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.itemName.value.trim();
  const amount = Number(elements.itemAmount.value);

  if (!name || amount <= 0) return;

  addBudgetItem({
    name,
    amount,
    type: elements.itemType.value,
    date: elements.itemDate.value
  }, elements.itemType.value === "income" ? "collected money" : "spotted a cost");

  elements.budgetForm.reset();
  elements.itemDate.value = dateOffset(0);
});

elements.goalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.goalName.value.trim();
  const amount = Number(elements.goalAmount.value);
  const changedGoal = Boolean(name) || amount > 0;

  if (!changedGoal) return;

  if (name) state.goalName = name;
  if (amount > 0) state.goalAmount = amount;
  addXp(20, "goal upgraded");

  elements.goalForm.reset();
  render();
});

document.querySelectorAll("[data-preset]").forEach((button) => {
  button.addEventListener("click", () => {
    const preset = presets[button.dataset.preset];
    elements.itemName.value = preset.name;
    elements.itemAmount.value = preset.amount;
    elements.itemType.value = preset.type;
    elements.itemDate.value = dateOffset(preset.days);
    showToast("Move loaded. Press Add to quest.");
  });
});

function clearMiniGameTimers() {
  window.clearInterval(miniGame.spawnTimer);
  window.clearInterval(miniGame.clockTimer);
  miniGame.spawnTimer = null;
  miniGame.clockTimer = null;
}

function spawnArcadeItem() {
  if (!miniGame.active) return;

  const item = document.createElement("button");
  const hazard = Math.random() < .28;
  item.type = "button";
  item.className = `falling-item ${hazard ? "hazard" : ""}`;
  item.textContent = hazard ? "!" : "$";
  item.style.left = `${Math.floor(Math.random() * 82) + 4}%`;
  item.setAttribute("aria-label", hazard ? "Avoid surprise cost" : "Catch coin");

  item.addEventListener("click", () => {
    miniGame.score = Math.max(0, miniGame.score + (hazard ? -2 : 1));
    elements.miniScore.textContent = miniGame.score;
    item.remove();
  });

  item.addEventListener("animationend", () => item.remove());
  elements.miniGameArea.appendChild(item);
}

function startMiniGame() {
  if (!goalIsUnlocked() || miniGame.active) return;

  clearMiniGameTimers();
  elements.miniGameArea.querySelectorAll(".falling-item").forEach((item) => item.remove());
  miniGame = { active: true, score: 0, time: 20, spawnTimer: null, clockTimer: null };
  elements.miniGameMessage.textContent = "";
  elements.startMiniGame.disabled = true;
  elements.miniScore.textContent = miniGame.score;
  elements.miniTime.textContent = miniGame.time;

  miniGame.spawnTimer = window.setInterval(spawnArcadeItem, 620);
  miniGame.clockTimer = window.setInterval(() => {
    miniGame.time -= 1;
    elements.miniTime.textContent = miniGame.time;
    if (miniGame.time <= 0) endMiniGame();
  }, 1000);
  spawnArcadeItem();
}

function endMiniGame() {
  clearMiniGameTimers();
  miniGame.active = false;
  elements.miniGameArea.querySelectorAll(".falling-item").forEach((item) => item.remove());
  state.highScore = Math.max(Number(state.highScore || 0), miniGame.score);
  state.arcadeWins = Number(state.arcadeWins || 0) + 1;
  addXp(Math.max(10, miniGame.score * 5), "arcade round finished");
  elements.miniGameMessage.textContent = `Round over. Score: ${miniGame.score}.`;
  render();
}

elements.startMiniGame.addEventListener("click", startMiniGame);

elements.resetButton.addEventListener("click", () => {
  clearMiniGameTimers();
  miniGame = { active: false, score: 0, time: 20, spawnTimer: null, clockTimer: null };
  state = defaultState();
  elements.itemDate.value = dateOffset(0);
  render();
});

elements.itemDate.value = dateOffset(0);
render();
