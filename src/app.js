// ============================================================
// Today in History — a tiny vanilla JavaScript PWA.
// Fetches an inspiring historical event for today's date.
// ============================================================

// Grab the parts of the page we'll update.
const dateEl = document.getElementById("date");
const cardEl = document.getElementById("card");
const refreshBtn = document.getElementById("refresh");
const greetingEl = document.getElementById("greeting");
const loginScreen = document.getElementById("login-screen");
const appScreen = document.getElementById("app-screen");
const loginForm = document.getElementById("login-form");
const nameInput = document.getElementById("name-input");
const logoutBtn = document.getElementById("logout");
const installBtn = document.getElementById("install");

// ============================================================
// SERVICE WORKER REGISTRATION
if ("serviceWorker" in navigator) { window.addEventListener("load", () => { navigator.serviceWorker.register("/service-worker.js"); }); }

// LOGIN
// ------------------------------------------------------------
// A simple sign-in: the user types their name and we save it
// in the browser (localStorage). No password, no server — this
// is just to personalize the greeting on each visit.
// ============================================================

const STORAGE_KEY = "today-in-history.name";

function getSavedName() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveName(name) {
  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // Ignore storage errors (e.g. private browsing).
  }
}

function clearName() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}

// Show one screen and hide the other.
function showLogin() {
  loginScreen.hidden = false;
  appScreen.hidden = true;
  setTimeout(() => nameInput.focus(), 50);
}

function showApp(name) {
  loginScreen.hidden = true;
  appScreen.hidden = false;
  greetingEl.textContent = `Good morning, ${name}! Have a great day today!`;
}

// Handle the sign-in form.
loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name) return;
  saveName(name);
  showApp(name);
  // Load events on first sign-in (only fetch once).
  if (!positiveEvents) loadAndShow();
});

// Handle sign-out.
logoutBtn.addEventListener("click", () => {
  clearName();
  nameInput.value = "";
  showLogin();
});

// ============================================================
// FILTERING SETUP
// ------------------------------------------------------------
// We only show TRULY uplifting events — moments where someone
// did a kind/brave/great thing, or a clearly good thing happened.
//
// Not just "interesting historical stuff": no military launches,
// no royal politics, no religious schisms, no neutral inventions.
//
// How it works:
//   1. REJECT if the text contains any negative keyword.
//   2. REJECT if it mentions military / political / religious /
//      generic-historical context (these are rarely "nice").
//   3. KEEP only if it contains at least one clearly positive
//      keyword from the tight allow-list below.
//   4. If nothing matches, we show a friendly fallback message
//      instead of falling back to a sad or neutral event.
// ============================================================

// Words/phrases that clearly mean "a good thing happened" or
// "someone did a kind/brave/great thing". Kept intentionally small
// and specific — vague verbs like "released" or "founded" are out
// because they apply equally to wars, weapons, and politics.
const POSITIVE_WORDS = [
  // Saving lives & helping people
  "rescued", "rescue", "rescues", "rescuing",
  "saved", "saves", "saving lives",
  "donated", "donates", "donating", "donation",
  "philanthrop", "charitable", "charity",
  "humanitarian", "volunteered", "volunteering",
  "helped", "helping the", "aid to",

  // Health & cures
  "cure for", "cured", "vaccine", "vaccinated", "vaccination",
  "antibiotic", "penicillin", "insulin",
  "eradicated", "eradication",

  // Peace, freedom & rights
  "peace treaty", "peace accord", "peace agreement",
  "nobel peace", "peace prize",
  "abolished slavery", "abolishes slavery", "abolition of slavery",
  "freed the slaves", "emancipation",
  "right to vote", "voting rights", "women's suffrage", "suffrage",
  "civil rights", "human rights", "equal rights",
  "independence", "liberated", "liberation",
  "reunited", "reunification",

  // Awards & honors for good work
  "nobel prize", "pulitzer", "knighted",
  "humanitarian award", "medal of honor",
  "named a saint", "canonized",

  // Sporting and human achievement (the cheerful kind)
  "olympic gold", "gold medal", "world record",
  "first woman to", "first person to", "first african american to",
  "youngest person to",

  // Opening good things for the public
  "opens a hospital", "opened a hospital",
  "opens a school", "opened a school",
  "opens an orphanage", "opened an orphanage",
  "opens a library", "opened a library",
  "opens a children's", "opened a children's",

  // Discoveries that help humanity (paired with a positive word)
  "breakthrough", "pioneered",
];

// Words that suggest a sad, violent, tragic, or otherwise
// not-truly-positive event. ANY match here rejects the event.
const NEGATIVE_WORDS = [
  // Death, mourning & violence
  "killed", "kills", "kill", "dies", "died", "dead", "death", "deaths",
  "fatal", "fatalities", "murder", "murdered", "murders",
  "assassinated", "assassination", "executed", "execution", "executes",
  "tortured", "torture", "wounded", "injured", "injuries",
  "casualties", "casualty", "perished", "perish", "slain", "lynched",
  "funeral", "funerals", "buried", "burial", "mourning", "mourned",
  "memorial", "tomb", "grave", "obituary", "eulogy", "wake",
  "suicide", "overdose", "drowned", "drowns", "starved", "starvation",

  // War, conflict & terror
  "war", "wars", "warfare", "battle", "battles", "invasion", "invades",
  "invaded", "attack", "attacks", "attacked", "siege", "besieged",
  "raid", "raids", "raided", "bomb", "bombs", "bombing", "bombed",
  "shelled", "shelling", "ambush", "ambushed", "massacre", "massacred",
  "shooting", "shoots", "shot dead", "gunman", "gunmen", "gunfire",
  "genocide", "holocaust", "atrocity", "atrocities", "violence",
  "violent", "conflict", "clash", "clashes", "uprising",
  "riot", "riots", "rioting", "rebellion", "rebel", "rebels",
  "revolt", "revolts", "coup", "overthrown", "overthrows", "overthrew",
  "hostage", "hostages", "kidnap", "kidnapped", "kidnapping",
  "terror", "terrorist", "terrorism", "hijack", "hijacked", "hijacking",
  "militants", "insurgents", "regime", "junta", "purge",

  // Military / weapons context (often "neutral" historical stuff
  // we want to skip even if no one explicitly dies in the sentence)
  "military", "army", "navy", "marines", "troops", "soldier", "soldiers",
  "warship", "battleship", "submarine", "fleet",
  "missile", "nuclear weapon", "atomic bomb", "weapon", "weapons",
  "armed forces", "regiment", "infantry", "cavalry",

  // Disasters
  "earthquake", "tsunami", "hurricane", "tornado", "cyclone", "typhoon",
  "flood", "floods", "flooding", "wildfire", "wildfires",
  "disaster", "disastrous", "tragedy", "tragic", "catastrophe",
  "explosion", "explodes", "exploded", "explosions",
  "crash", "crashes", "crashed", "crashing",
  "collapse", "collapses", "collapsed",
  "sank", "sinks", "sunk", "sinking", "shipwreck", "derailed",
  "destroyed", "destroys", "destruction", "devastated", "devastating",
  "epidemic", "pandemic", "plague", "outbreak", "famine", "drought",
  "burned down", "burns down",

  // Oppression & loss of power
  "slavery", "slaves", "enslaved", "persecution", "persecuted",
  "expelled", "expels", "deported", "deportation",
  "imprisoned", "imprisonment", "jailed", "arrested", "arrest",
  "convicted", "conviction", "sentenced", "abdicates", "abdicated",
  "abdication", "deposed", "exile", "exiled", "banished",
  "resigns", "resigned", "resignation", "scandal", "impeached",
  "condemned", "condemns", "condemnation", "denounced", "denounces",
  "boycott", "sanctions", "embargo", "outlawed",

  // Religious / political schism stuff (rarely a "nice" moment)
  "excommunicated", "schism", "heretic", "heresy", "inquisition",
  "crusade", "crusades", "papal bull",

  // Decline
  "bankrupt", "bankruptcy", "recession", "depression", "crisis",
  "shutdown", "closure", "closes", "closed down", "abandoned",
  "demolished", "demolishes", "razed", "leveled",
];

// Note that POSITIVE_WORDS includes some multi-word phrases — the
// `includes()` check below works for both single words and phrases.
//
// Special case: many positive entries contain "slavery" or "slaves"
// (e.g. "abolished slavery", "freed the slaves") which would also
// match the NEGATIVE list. So we check positives FIRST for those.
function isPositive(text) {
  const lower = text.toLowerCase();

  // Strong positive phrases that override the negative filter:
  // an event about ending slavery is good news, even though the
  // word "slavery" is on the negative list.
  const STRONG_OVERRIDES = [
    "abolished slavery", "abolishes slavery", "abolition of slavery",
    "freed the slaves", "emancipation",
    "peace treaty", "peace accord", "peace agreement",
    "nobel peace",
  ];
  const hasOverride = STRONG_OVERRIDES.some((p) => lower.includes(p));

  // Step 1: reject anything with negative keywords (unless overridden).
  if (!hasOverride && NEGATIVE_WORDS.some((word) => lower.includes(word))) {
    return false;
  }

  // Step 2: keep only events with at least one positive keyword.
  return POSITIVE_WORDS.some((word) => lower.includes(word));
}

// Filter a list of events down to only the positive ones.
function filterPositive(events) {
  return events.filter((event) => isPositive(event.text));
}

// ============================================================
// HELPERS
// ============================================================

// Format today's date nicely, e.g. "Friday, April 25".
function formatDate(date) {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// Pick one random item from a list.
function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// Make text safe to insert into the page as HTML.
function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// ============================================================
// RENDERING
// ============================================================

// Show the chosen event in the card.
function renderEvent(event) {
  const safeText = escapeHtml(event.text);
  cardEl.innerHTML = `
    <span class="year">${event.year}</span>
    <p class="event-text">${safeText}</p>
  `;
}

// Show the loading animation.
function renderLoading() {
  cardEl.innerHTML = `
    <div class="loader" aria-label="Loading">
      <span></span><span></span><span></span>
    </div>
  `;
}

// Show a message (for errors or empty states).
function renderMessage(message) {
  cardEl.innerHTML = `<p class="error">${escapeHtml(message)}</p>`;
}

// ============================================================
// CURATED FALLBACK MOMENTS
// ------------------------------------------------------------
// A hand-picked list of clearly positive moments in history.
// Used when today's Wikipedia events have nothing uplifting
// (which happens a lot now that the filter is so strict).
// ============================================================
const CURATED_POSITIVE = [
  { year: 1955, text: "Jonas Salk's polio vaccine was declared safe and effective, beginning the protection of millions of children worldwide." },
  { year: 1928, text: "Alexander Fleming discovered penicillin, leading to the first true antibiotic and saving countless lives." },
  { year: 1865, text: "The Thirteenth Amendment to the U.S. Constitution was ratified, abolishing slavery throughout the country." },
  { year: 1893, text: "New Zealand became the first self-governing country to grant all women the right to vote." },
  { year: 1979, text: "Mother Teresa was awarded the Nobel Peace Prize for her humanitarian work with the poor in Calcutta." },
  { year: 1969, text: "Apollo 11 astronauts safely returned to Earth after the first crewed mission to land on the Moon." },
  { year: 1989, text: "The Berlin Wall came down peacefully, reuniting families who had been separated for nearly three decades." },
  { year: 1994, text: "Nelson Mandela was inaugurated as the first democratically elected president of South Africa." },
  { year: 1980, text: "The World Health Organization announced that smallpox had been eradicated worldwide." },
  { year: 1964, text: "The Civil Rights Act was signed into U.S. law, prohibiting discrimination based on race, color, religion, sex, or national origin." },
  { year: 1947, text: "Jackie Robinson became the first African American player in modern Major League Baseball, breaking the colour barrier." },
  { year: 1953, text: "Edmund Hillary and Tenzing Norgay became the first climbers confirmed to reach the summit of Mount Everest, helping each other to the top." },
  { year: 2014, text: "Malala Yousafzai received the Nobel Peace Prize for her work championing every child's right to an education." },
  { year: 1922, text: "Frederick Banting and Charles Best gave the first successful insulin injection to a person with diabetes, transforming the disease from a death sentence into a manageable condition." },
  { year: 1903, text: "Marie Curie became the first woman to win a Nobel Prize, honoured for her pioneering research on radioactivity." },
  { year: 1955, text: "Rosa Parks refused to give up her seat on a Montgomery bus, sparking a movement that would expand civil rights for millions." },
  { year: 1990, text: "Nelson Mandela walked free after 27 years in prison, beginning the peaceful end of apartheid in South Africa." },
  { year: 1959, text: "The Antarctic Treaty was signed, dedicating an entire continent to peace and scientific cooperation." },
  { year: 1948, text: "The United Nations adopted the Universal Declaration of Human Rights, affirming dignity and equal rights for all people." },
  { year: 1985, text: "Live Aid concerts in London and Philadelphia raised over $125 million for famine relief in Ethiopia." },
];

// ============================================================
// DATA LOADING
// ============================================================

// We keep only the POSITIVE events from today, so every refresh
// is guaranteed to be uplifting.
let positiveEvents = null;
let lastShownText = null;

// Fetch today's events from Wikipedia's free "On This Day" API.
async function fetchEvents() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  const url = `https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${month}/${day}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load events (status ${response.status}).`);
  }

  const data = await response.json();

  // Wikipedia returns { events: [{ year, text, pages }, ...] }
  return (data.events || []).map((e) => ({
    year: e.year,
    text: e.text,
  }));
}

// Pick and show one positive event. Avoids repeating the same
// event twice in a row when the user taps "Show another".
function showOneEvent() {
  if (!positiveEvents || positiveEvents.length === 0) {
    renderMessage(
      "No uplifting moments matched today's filter. Try again tomorrow!"
    );
    return;
  }

  // Avoid showing the exact same event twice in a row.
  let pool = positiveEvents;
  if (pool.length > 1 && lastShownText !== null) {
    const without = pool.filter((e) => e.text !== lastShownText);
    if (without.length > 0) pool = without;
  }

  const chosen = pickRandom(pool);
  lastShownText = chosen.text;
  renderEvent(chosen);
}

// Load events for the first time, then show one.
// We always blend today's matched Wikipedia events with our
// curated list, so "Show another" has a deep, varied pool and
// never repeats the same one or two events.
async function loadAndShow() {
  renderLoading();
  try {
    const allEvents = await fetchEvents();
    const matched = filterPositive(allEvents);
    console.info(
      `Filter kept ${matched.length} of ${allEvents.length} events.`
    );

    // Combine: today's matches first, then curated as backup variety.
    positiveEvents = [...matched, ...CURATED_POSITIVE];
    showOneEvent();
  } catch (err) {
    console.error(err);
    // Even offline we can show something nice.
    positiveEvents = [...CURATED_POSITIVE];
    showOneEvent();
  }
}

// ============================================================
// INTERACTIONS
// ============================================================

// Wire up the refresh button.
refreshBtn.addEventListener("click", async () => {
  refreshBtn.classList.add("spinning");
  refreshBtn.disabled = true;

  try {
    if (!positiveEvents) {
      await loadAndShow();
    } else {
      // Brief pause so the spin animation is visible.
      renderLoading();
      await new Promise((resolve) => setTimeout(resolve, 350));
      showOneEvent();
    }
  } finally {
    refreshBtn.disabled = false;
    setTimeout(() => refreshBtn.classList.remove("spinning"), 400);
  }
});

// Show today's date right away (visible once signed in).
dateEl.textContent = formatDate(new Date());

// Decide which screen to show on startup.
const savedName = getSavedName();
if (savedName) {
  showApp(savedName);
  loadAndShow();
} else {
  showLogin();
}

// ============================================================
// INSTALL PROMPT
// ------------------------------------------------------------
// When the browser decides the app is installable, it fires a
// "beforeinstallprompt" event. We catch it, show our Install
// button, and trigger the official install dialog on click.
// ============================================================
let deferredInstall = null;

window.addEventListener("beforeinstallprompt", (event) => {
  // Stop the browser's automatic mini-prompt so we control timing.
  event.preventDefault();
  deferredInstall = event;
  installBtn.hidden = false;
});

installBtn.addEventListener("click", async () => {
  if (!deferredInstall) return;
  installBtn.disabled = true;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  installBtn.hidden = true;
  installBtn.disabled = false;
});

// Once installed, hide the button (some browsers fire this).
window.addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  deferredInstall = null;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/service-worker.js")
      .catch((err) => console.warn("Service worker failed:", err));
  });

  // When a new service worker takes over, reload once so the page
  // matches the freshly cached files.
  let hasReloaded = false;
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "SW_UPDATED" && !hasReloaded) {
      hasReloaded = true;
      window.location.reload();
    }
  });
}
