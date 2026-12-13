(() => {
const board = document.getElementById("board");
const settingsForm = document.getElementById("settings");
const shuffleButton = document.getElementById("shuffle");
const resetButton = document.getElementById("reset");
const hintButton = document.getElementById("hint");
const previewButton = document.getElementById("preview");
const statusMessage = document.getElementById("status");
const summary = document.getElementById("game_summary");
const themeNames = {
  snowman: "Snowman",
  santa: "Santa",
  gingerbread: "Gingerbread"
};
const shuffleStepsPerRow = {
  easy: 10,
  normal: 25,
  hard: 50,
  auto: 20
};

let settings = {
  image: "img/santa.webp",
  theme: "santa",
  size: 4,
  difficulty: "auto"
};
let grid = [];
let size = settings.size;
let moves = 0;
let elapsedSeconds = 0;
let timerId = null;
let startedAt = null;
let gameStarted = false;
let gameComplete = false;
let activeRound = null;

function setTime(value) {
  window.PuzzleUI?.setTime(value);
}

function setMoves(value) {
  window.PuzzleUI?.setMoves(value);
}

function setStatus(value) {
  if (window.PuzzleUI) {
    window.PuzzleUI.setStatus(value);
  } else {
    statusMessage.textContent = value;
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function updateTimer() {
  elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
  setTime(elapsedSeconds);
}

function stopTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
  if (startedAt !== null) updateTimer();
  startedAt = null;
}

function startTimer() {
  stopTimer();
  elapsedSeconds = 0;
  startedAt = Date.now();
  setTime(0);
  timerId = window.setInterval(updateTimer, 250);
}

function setGameLocked(locked) {
  settingsForm.querySelectorAll("select, input").forEach(control => {
    control.disabled = locked;
  });
  resetButton.disabled = locked;
  hintButton.disabled = locked || !gameStarted;
  previewButton.disabled = locked;
  shuffleButton.disabled = false;
  board.classList.toggle("locked", locked);
}

function makeSolvedGrid() {
  return Array.from({ length: size * size }, (_, index) =>
    index === size * size - 1 ? 0 : index + 1
  );
}

function renderBoard() {
  board.style.setProperty("--n", size);
  const cells = grid.map((value, index) => {
    if (value === 0) {
      const blank = document.createElement("div");
      blank.className = "blank";
      blank.setAttribute("aria-label", "Empty space");
      return blank;
    }

    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.disabled = gameComplete;
    tile.dataset.value = value;
    tile.setAttribute("aria-label", `Tile ${value}`);
    tile.style.backgroundImage = `url("${settings.image}")`;
    tile.style.backgroundSize = `${size * 100}% ${size * 100}%`;

    const goalIndex = value - 1;
    const goalX = goalIndex % size;
    const goalY = Math.floor(goalIndex / size);
    tile.style.backgroundPosition =
      `${size === 1 ? 0 : goalX / (size - 1) * 100}% ` +
      `${size === 1 ? 0 : goalY / (size - 1) * 100}%`;

    if (gameStarted && !gameComplete && getMovableIndexes(grid.indexOf(0)).includes(index)) {
      tile.classList.add("movable");
    }

    if (settingsForm.elements.numbers.checked) {
      const number = document.createElement("span");
      number.textContent = value;
      tile.append(number);
    }
    return tile;
  });

  board.replaceChildren(...cells);
}

function getMovableIndexes(blankIndex) {
  const row = Math.floor(blankIndex / size);
  const column = blankIndex % size;
  const movable = [];

  if (row > 0) movable.push(blankIndex - size);
  if (row < size - 1) movable.push(blankIndex + size);
  if (column > 0) movable.push(blankIndex - 1);
  if (column < size - 1) movable.push(blankIndex + 1);

  return movable;
}

function swapWithBlank(tileIndex) {
  const blankIndex = grid.indexOf(0);
  if (!getMovableIndexes(blankIndex).includes(tileIndex)) return false;

  [grid[blankIndex], grid[tileIndex]] = [grid[tileIndex], grid[blankIndex]];
  return true;
}

function isSolved() {
  return grid.every((value, index) =>
    value === (index === grid.length - 1 ? 0 : index + 1)
  );
}

function checkFinished() {
  if (!isSolved()) return false;

  gameComplete = true;
  stopTimer();
  setGameLocked(true);
  renderBoard();

  const themeName = themeNames[activeRound.theme] || "Puzzle";
  summary.textContent =
    `Puzzle complete! ${activeRound.size} × ${activeRound.size} ${themeName} ` +
    `(${activeRound.difficulty}) — time ${formatTime(elapsedSeconds)}, ${moves} moves.`;
  summary.hidden = false;
  setStatus("Puzzle complete. Press Shuffle to play again.");
  return true;
}

function moveTile(tileIndex) {
  if (!gameStarted || gameComplete || !swapWithBlank(tileIndex)) return false;

  moves++;
  setMoves(moves);
  renderBoard();
  checkFinished();
  return true;
}

function startGame() {
  size = Number(settingsForm.elements.board_size.value) || 4;
  settings.size = size;
  settings.difficulty = settingsForm.elements.difficulty.value;
  grid = makeSolvedGrid();
  moves = 0;
  setMoves(0);
  summary.hidden = true;
  summary.textContent = "";

  const steps = (shuffleStepsPerRow[settings.difficulty] || shuffleStepsPerRow.auto) * size;
  let previousBlankIndex = -1;

  for (let step = 0; step < steps; step++) {
    const blankIndex = grid.indexOf(0);
    let choices = getMovableIndexes(blankIndex)
      .filter(index => index !== previousBlankIndex);
    if (choices.length === 0) choices = getMovableIndexes(blankIndex);

    const tileIndex = choices[Math.floor(Math.random() * choices.length)];
    previousBlankIndex = blankIndex;
    swapWithBlank(tileIndex);
  }

  if (isSolved()) {
    swapWithBlank(getMovableIndexes(grid.indexOf(0))[0]);
  }

  activeRound = {
    size,
    difficulty: settings.difficulty,
    theme: settings.theme
  };
  gameStarted = true;
  gameComplete = false;
  setGameLocked(false);
  startTimer();
  renderBoard();
  setStatus("Puzzle started. Slide a highlighted tile to move.");
}

function resetGame() {
  stopTimer();
  size = Number(settingsForm.elements.board_size.value) || 4;
  settings.size = size;
  grid = makeSolvedGrid();
  moves = 0;
  gameStarted = false;
  gameComplete = false;
  activeRound = null;
  setTime(0);
  setMoves(0);
  summary.hidden = true;
  summary.textContent = "";
  setGameLocked(false);
  renderBoard();
  setStatus("Board reset. Choose your settings and press Shuffle to start.");
}

function getHint() {

}

function handleSettingsChange(event) {
  settings = { ...settings, ...event.detail };
  if (grid.length) renderBoard();
}

board.addEventListener("click", event => {
  const tile = event.target.closest(".tile");
  if (!tile || !board.contains(tile)) return;
  const tileIndex = grid.indexOf(Number(tile.dataset.value));
  moveTile(tileIndex);
});

document.addEventListener("puzzle:settings-change", handleSettingsChange);
document.addEventListener("puzzle:shuffle", startGame);
document.addEventListener("puzzle:reset", resetGame);
document.addEventListener("puzzle:hint", getHint);

window.addEventListener("beforeunload", stopTimer);

setTime(0);
setMoves(0);
setGameLocked(false);
})();
