
const $ = selector => document.querySelector(selector);

const settings = $('#settings');
const board = $('#board');
const preview = $('#preview');
const full = $('#full');

const themes = {
  snowman: {
    css: 'sleigh',
    image: 'img/snowman.webp',
    name: 'Snowman'
  },
  santa: {
    css: 'workshop',
    image: 'img/santa.webp',
    name: 'Santa'
  },
  gingerbread: {
    css: 'gingerbread',
    image: 'img/gingerbread.webp',
    name: 'Gingerbread'
  }
};

function sendEvent(name, detail = {}) {
  document.dispatchEvent(new CustomEvent(`puzzle:${name}`, {
    detail
  }));
}

function updateSettings() {
  const values = Object.fromEntries(new FormData(settings));
  const theme = themes[values.theme] || themes.santa;

  document.body.dataset.theme = theme.css;
  document.body.classList.toggle('night', settings.elements.night.checked);

  board.classList.toggle('no-numbers', !settings.elements.numbers.checked);

  $('#goal').textContent = `${theme.name} puzzle`;
  $('#festive').textContent = `${values.board_size} × ${values.board_size} puzzle`;

full.src = theme.image;
board.style.backgroundImage = `url("${theme.image}")`;

  if (!full.hidden) {
    full.hidden = false;
  }

  sendEvent('settings-change', {
    theme: values.theme,
    image: theme.image,
    size: Number(values.board_size),
    difficulty: values.difficulty,
    numbers: settings.elements.numbers.checked,
    sound: settings.elements.sound.checked,
    night: settings.elements.night.checked
  });
}

settings.addEventListener('change', updateSettings);

settings.addEventListener('submit', event => {
  event.preventDefault();
});

$('#shuffle').addEventListener('click', () => {
  sendEvent('shuffle');
});

$('#reset').addEventListener('click', () => {
  sendEvent('reset');
});

$('#hint').addEventListener('click', () => {
  sendEvent('hint');
});

preview.addEventListener('click', () => {
  if (full.hidden) {
    const theme = themes[settings.elements.theme.value];

    full.src = theme.image;
    full.hidden = false;
    preview.textContent = 'Hide Preview';
  } else {
    full.hidden = true;
    preview.textContent = 'Preview';
  }
});

full.addEventListener('error', () => {
  $('#status').textContent = `Could not load image: ${full.getAttribute('src')}`;
});

full.addEventListener('load', () => {
  $('#status').textContent = 'Image loaded successfully.';
});

$('#auth').addEventListener('submit', event => {
  event.preventDefault();
  $('#server').textContent = 'Account features will be available when the server is connected.';
});

$('#refresh').addEventListener('click', () => {
  $('#server').textContent = 'Online features are not available yet.';
});

$('#logout').addEventListener('click', event => {
  event.preventDefault();
});

$('#time').textContent = '0';
$('#moves').textContent = '0';
$('#status').textContent = 'Choose your settings and shuffle to start.';
$('#server').textContent = 'Online features coming soon.';

preview.disabled = false;

updateSettings();

window.PuzzleUI = {
  setTime(value) {
    $('#time').textContent = value;
  },

  setMoves(value) {
    $('#moves').textContent = value;
  },

  setStatus(value) {
    $('#status').textContent = value;
  },

  setHintAvailable(value) {
    $('#hint').disabled = !value;
  },

  setPreviewAvailable(value) {
    preview.disabled = !value;
  },

  setBoard(boardElement) {
    board.replaceChildren(boardElement);
  }
};
