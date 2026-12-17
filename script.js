// The five locations to find. Each area is a box around the building,
// with edges in degrees (building outlines from OpenStreetMap).
const LOCATIONS = [
  {
    name: "University Library",
    bounds: { north: 34.24042, south: 34.23979, west: -118.53006, east: -118.5286 },
  },
  {
    name: "Campus Store Complex (Bookstore)",
    bounds: { north: 34.23785, south: 34.23692, west: -118.52881, east: -118.52752 },
  },
  {
    name: "Jacaranda Hall",
    bounds: { north: 34.24216, south: 34.24093, west: -118.52955, east: -118.52775 },
  },
  {
    name: "Manzanita Hall",
    bounds: { north: 34.23792, south: 34.2368, west: -118.53074, east: -118.52943 },
  },
  {
    name: "Student Recreation Center",
    bounds: { north: 34.2407, south: 34.23925, west: -118.52527, east: -118.52458 },
  },
];

// The part of campus that is always visible.
const CAMPUS_BOUNDS = { north: 34.2428, south: 34.236, west: -118.5335, east: -118.5238 };

// Hide every label so the map gives nothing away.
const BLANK_MAP_STYLE = [{ elementType: "labels", stylers: [{ visibility: "off" }] }];

const CORRECT_COLOR = "#2e9e4f";
const WRONG_COLOR = "#dd0150";

// Rapid extra clicks can register as a second double-click; ignore those.
const GUESS_COOLDOWN_MILLISECONDS = 700;

const TIMER_REFRESH_MILLISECONDS = 100;

// Finished games are saved in this browser under this name.
const ATTEMPTS_STORAGE_KEY = "csun-map-quiz-attempts";

const mapElement = document.getElementById("map");
const progressElement = document.getElementById("progress");
const feedbackElement = document.getElementById("feedback");
const hintElement = document.getElementById("hint");
const promptElement = document.getElementById("prompt");
const restartButton = document.getElementById("restart");
const correctCountElement = document.getElementById("correct-count");
const wrongCountElement = document.getElementById("wrong-count");
const scoreElement = document.getElementById("score");
const timerElement = document.getElementById("timer");
const highScoreElement = document.getElementById("high-score");
const guessesSection = document.getElementById("guesses-section");
const guessesList = document.getElementById("guesses");
const attemptsSection = document.getElementById("attempts-section");
const attemptsCountElement = document.getElementById("attempts-count");
const attemptsList = document.getElementById("attempts");

let campusMap = null;
let guessResults = []; // One { isCorrect, durationMilliseconds } per answered location, in order.
let locationRectangles = []; // Rectangles drawn on the map so far.
let lastGuessTime = -Infinity;
let questionStartTime = null; // Null until the map is ready to be clicked.
let previousAttempts = loadPreviousAttempts(); // Finished games, oldest first.

// Called by the Google Maps script once it has loaded.
function initializeMap() {
  campusMap = new google.maps.Map(mapElement, {
    center: { lat: 34.2394, lng: -118.52865 },
    zoom: 17,
    styles: BLANK_MAP_STYLE,
    isFractionalZoomEnabled: true,
    clickableIcons: false,
    draggableCursor: "crosshair",
    // Turn off all panning and zooming.
    disableDefaultUI: true,
    disableDoubleClickZoom: true,
    gestureHandling: "none",
    keyboardShortcuts: false,
  });

  fitMapToCampus();
  const mapResizeObserver = new ResizeObserver(fitMapToCampus);
  mapResizeObserver.observe(mapElement);

  campusMap.addListener("dblclick", handleMapDoubleClick);
  questionStartTime = performance.now();
}

function fitMapToCampus() {
  campusMap.fitBounds(CAMPUS_BOUNDS, 0);
}

function handleMapDoubleClick(mouseEvent) {
  const currentTime = performance.now();
  const isTooSoon = currentTime - lastGuessTime < GUESS_COOLDOWN_MILLISECONDS;
  if (isGameOver() || isTooSoon) return;
  lastGuessTime = currentTime;

  const currentLocation = LOCATIONS[guessResults.length];
  const clickedLatitude = mouseEvent.latLng.lat();
  const clickedLongitude = mouseEvent.latLng.lng();
  const isCorrect = isInsideBounds(currentLocation.bounds, clickedLatitude, clickedLongitude);

  guessResults.push({ isCorrect, durationMilliseconds: currentTime - questionStartTime });
  questionStartTime = currentTime;
  showLocationArea(currentLocation.bounds, isCorrect ? CORRECT_COLOR : WRONG_COLOR);
  if (isGameOver()) saveAttempt();
  updateSidebar();
}

function isGameOver() {
  return guessResults.length === LOCATIONS.length;
}

function countCorrectGuesses() {
  return guessResults.filter((guessResult) => guessResult.isCorrect).length;
}

// Time spent on the answered questions, plus the current one while still playing.
function getElapsedMilliseconds() {
  const answeredMilliseconds = guessResults.reduce(
    (totalMilliseconds, guessResult) => totalMilliseconds + guessResult.durationMilliseconds,
    0
  );
  const isTimerRunning = questionStartTime !== null && !isGameOver();
  return answeredMilliseconds + (isTimerRunning ? performance.now() - questionStartTime : 0);
}

function isInsideBounds(bounds, latitude, longitude) {
  return (
    latitude >= bounds.south &&
    latitude <= bounds.north &&
    longitude >= bounds.west &&
    longitude <= bounds.east
  );
}

function showLocationArea(bounds, color) {
  const locationRectangle = new google.maps.Rectangle({
    map: campusMap,
    bounds: bounds,
    clickable: false, // Let later double-clicks reach the map.
    fillColor: color,
    fillOpacity: 0.35,
    strokeColor: color,
    strokeWeight: 2,
  });
  locationRectangles.push(locationRectangle);
}

function restartGame() {
  locationRectangles.forEach((locationRectangle) => locationRectangle.setMap(null));
  locationRectangles = [];
  guessResults = [];
  lastGuessTime = -Infinity;
  questionStartTime = performance.now();
  updateSidebar();
}

function saveAttempt() {
  previousAttempts.push({
    correctCount: countCorrectGuesses(),
    durationMilliseconds: Math.round(getElapsedMilliseconds()),
    completedAt: Date.now(),
  });
  try {
    localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(previousAttempts));
  } catch (storageError) {
    // Storage is blocked or full: attempts last until the page is closed.
  }
}

function loadPreviousAttempts() {
  try {
    const savedAttempts = JSON.parse(localStorage.getItem(ATTEMPTS_STORAGE_KEY));
    return Array.isArray(savedAttempts) ? savedAttempts : [];
  } catch (storageError) {
    return [];
  }
}

// Another tab finished a game, so pick up its attempt.
function handleStorageChange(storageEvent) {
  if (storageEvent.key !== ATTEMPTS_STORAGE_KEY) return;
  previousAttempts = loadPreviousAttempts();
  updateAttempts();
}

// The most correct answers wins, and a tie goes to the faster time.
function findBestAttempt() {
  const rankedAttempts = [...previousAttempts].sort(
    (firstAttempt, secondAttempt) =>
      secondAttempt.correctCount - firstAttempt.correctCount ||
      firstAttempt.durationMilliseconds - secondAttempt.durationMilliseconds
  );
  return rankedAttempts[0];
}

// For example, 83456 milliseconds becomes "1:23.4".
function formatDuration(durationMilliseconds) {
  const totalTenths = Math.floor(durationMilliseconds / 100);
  const minutes = Math.floor(totalTenths / 600);
  const seconds = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

function updateTimer() {
  timerElement.textContent = formatDuration(getElapsedMilliseconds());
}

// Update the sidebar to match the current state of the game.
function updateSidebar() {
  const totalCount = LOCATIONS.length;
  const answeredCount = guessResults.length;
  const correctCount = countCorrectGuesses();
  const wrongCount = answeredCount - correctCount;

  const currentLocationNumber = Math.min(answeredCount + 1, totalCount);
  progressElement.textContent = `${currentLocationNumber} of ${totalCount}`;
  hintElement.textContent = isGameOver() ? "Final score" : "Double-click the map on";
  promptElement.textContent = isGameOver()
    ? `You got ${correctCount} out of ${totalCount} correct`
    : LOCATIONS[answeredCount].name;
  restartButton.hidden = !isGameOver();

  feedbackElement.hidden = answeredCount === 0;
  if (answeredCount > 0) {
    const wasLastGuessCorrect = guessResults[answeredCount - 1].isCorrect;
    const lastLocationName = LOCATIONS[answeredCount - 1].name;
    feedbackElement.className = `feedback ${getResultClassName(wasLastGuessCorrect)}`;
    feedbackElement.textContent = wasLastGuessCorrect
      ? `Correct! You found ${lastLocationName}.`
      : `Wrong. ${lastLocationName} is shown in red.`;
  }

  correctCountElement.textContent = correctCount;
  wrongCountElement.textContent = wrongCount;
  scoreElement.textContent = `${correctCount} / ${totalCount}`;

  guessesSection.hidden = answeredCount === 0;
  guessesList.replaceChildren(...guessResults.map(createGuessRow));

  updateTimer();
  updateAttempts();
}

function updateAttempts() {
  const bestAttempt = findBestAttempt();
  highScoreElement.textContent = bestAttempt
    ? `${bestAttempt.correctCount} / ${LOCATIONS.length} in ${formatDuration(bestAttempt.durationMilliseconds)}`
    : "None yet";

  attemptsSection.hidden = previousAttempts.length === 0;
  attemptsCountElement.textContent = previousAttempts.length;
  attemptsList.replaceChildren(...previousAttempts.map(createAttemptRow).reverse());
}

function createGuessRow(guessResult, locationIndex) {
  return createRow(
    createSpan(LOCATIONS[locationIndex].name),
    createSpan(formatDuration(guessResult.durationMilliseconds), "time"),
    createSpan(
      guessResult.isCorrect ? "Correct" : "Wrong",
      `result ${getResultClassName(guessResult.isCorrect)}`
    )
  );
}

function createAttemptRow(attempt) {
  const completedDate = new Date(attempt.completedAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return createRow(
    createSpan(completedDate),
    createSpan(formatDuration(attempt.durationMilliseconds), "time"),
    createSpan(`${attempt.correctCount} / ${LOCATIONS.length}`, "result")
  );
}

function createRow(...cellElements) {
  const rowElement = document.createElement("li");
  rowElement.append(...cellElements);
  return rowElement;
}

function createSpan(text, className = "") {
  const spanElement = document.createElement("span");
  spanElement.className = className;
  spanElement.textContent = text;
  return spanElement;
}

function getResultClassName(isCorrect) {
  return isCorrect ? "is-correct" : "is-wrong";
}

function showMapError() {
  questionStartTime = null; // The game can't be played, so stop the timer.
  mapElement.textContent = "The map could not be loaded. Check your connection and API key.";
}

// Google calls this when it rejects the API key.
window.gm_authFailure = showMapError;

restartButton.addEventListener("click", restartGame);
window.addEventListener("storage", handleStorageChange);
setInterval(updateTimer, TIMER_REFRESH_MILLISECONDS);
updateSidebar();
