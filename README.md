# Project 2 - Finn Bishop - COMP 484

Please scroll down to view unique methods.  

## 🚀 Live Demo

You can view the published website on github pages: https://finn-bishop.github.io/fb-project4/index.html

### Inspiration for CSS
Insirpation drawn from flysto (a cool aviation website I like): https://www.flysto.net/

## Unique Methods

The snippets below are from [script.js](script.js).

### Timer

The timer starts when the map is ready and stops on the fifth guess. Each guess saves how long it took, then starts timing the next question:

```js
guessResults.push({ isCorrect, durationMilliseconds: currentTime - questionStartTime });
questionStartTime = currentTime;
```

The total time is the sum of the answered questions, plus the current question while the game is still going:

```js
const TIMER_REFRESH_MILLISECONDS = 100;

function updateTimer() {
  timerElement.textContent = formatDuration(getElapsedMilliseconds());
}

function formatDuration(durationMilliseconds) {
  const totalTenths = Math.floor(durationMilliseconds / 100);
  const minutes = Math.floor(totalTenths / 600);
  const seconds = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

setInterval(updateTimer, TIMER_REFRESH_MILLISECONDS);
```

### High Score

When a game ends, its score, time and date are added to the list of previous attempts. The list is saved in the browser with `localStorage`, so it is still there after a refresh:

```js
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
```

