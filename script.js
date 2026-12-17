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

const mapElement = document.getElementById("map");
const progressElement = document.getElementById("progress");
const feedbackElement = document.getElementById("feedback");
const hintElement = document.getElementById("hint");
const promptElement = document.getElementById("prompt");
const restartButton = document.getElementById("restart");
const correctCountElement = document.getElementById("correct-count");
const wrongCountElement = document.getElementById("wrong-count");
const scoreElement = document.getElementById("score");
const guessesSection = document.getElementById("guesses-section");
const guessesList = document.getElementById("guesses");

let campusMap = null;
let guessResults = []; // One boolean per answered location, in order.
let locationRectangles = []; // Rectangles drawn on the map so far.
let lastGuessTime = -Infinity;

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
}

function fitMapToCampus() {
  campusMap.fitBounds(CAMPUS_BOUNDS, 0);
}

function handleMapDoubleClick(mouseEvent) {
  const currentTime = performance.now();
  const isGameOver = guessResults.length === LOCATIONS.length;
  const isTooSoon = currentTime - lastGuessTime < GUESS_COOLDOWN_MILLISECONDS;
  if (isGameOver || isTooSoon) return;
  lastGuessTime = currentTime;

  const currentLocation = LOCATIONS[guessResults.length];
  const clickedLatitude = mouseEvent.latLng.lat();
  const clickedLongitude = mouseEvent.latLng.lng();
  const isCorrect = isInsideBounds(currentLocation.bounds, clickedLatitude, clickedLongitude);

  guessResults.push(isCorrect);
  showLocationArea(currentLocation.bounds, isCorrect ? CORRECT_COLOR : WRONG_COLOR);
  updateSidebar();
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
  updateSidebar();
}

// Update the sidebar to match the current state of the game.
function updateSidebar() {
  const totalCount = LOCATIONS.length;
  const answeredCount = guessResults.length;
  const correctCount = guessResults.filter((isCorrect) => isCorrect).length;
  const wrongCount = answeredCount - correctCount;
  const isGameOver = answeredCount === totalCount;

  const currentLocationNumber = Math.min(answeredCount + 1, totalCount);
  progressElement.textContent = `${currentLocationNumber} of ${totalCount}`;
  hintElement.textContent = isGameOver ? "Final score" : "Double-click the map on";
  promptElement.textContent = isGameOver
    ? `You got ${correctCount} out of ${totalCount} correct`
    : LOCATIONS[answeredCount].name;
  restartButton.hidden = !isGameOver;

  feedbackElement.hidden = answeredCount === 0;
  if (answeredCount > 0) {
    const wasLastGuessCorrect = guessResults[answeredCount - 1];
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
}

function createGuessRow(isCorrect, locationIndex) {
  const resultElement = document.createElement("span");
  resultElement.className = `result ${getResultClassName(isCorrect)}`;
  resultElement.textContent = isCorrect ? "Correct" : "Wrong";

  const rowElement = document.createElement("li");
  rowElement.append(LOCATIONS[locationIndex].name, resultElement);
  return rowElement;
}

function getResultClassName(isCorrect) {
  return isCorrect ? "is-correct" : "is-wrong";
}

function showMapError() {
  mapElement.textContent = "The map could not be loaded. Check your connection and API key.";
}

// Google calls this when it rejects the API key.
window.gm_authFailure = showMapError;

restartButton.addEventListener("click", restartGame);
updateSidebar();
