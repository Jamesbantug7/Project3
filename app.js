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

const story = [
  ['The Missing Sleigh', 'Snow is falling on the North Pole and Santa\'s sleigh has been taken apart for its yearly check. Every picture in the workshop is in pieces too. Can you put one back together before the elves clock off?'],
  ['The First Gift', 'The elves cheer. With the first picture fixed, the toy line hums back to life and the very first gift of the night rolls off the belt.'],
  ['Reindeer Roll Call', 'Dasher, Dancer and the rest are lined up, but their harness map is a jumble. Another puzzle solved, and every reindeer finds its place.'],
  ['The Gingerbread Gate', 'A gate made of gingerbread blocks the road to the sleigh yard. It only opens for someone who can slide its candy tiles back into order.'],
  ['Northern Lights', 'The sky glows green and purple as the last big puzzle comes together. The sleigh bells begin to ring.'],
  ['Christmas Eve', 'The sleigh lifts off, loaded with every gift you helped to repair. Santa waves down: the night is saved. Merry Christmas!']
];

const festiveUnlocks = [[1, 'evergreen'], [3, 'candycane'], [6, 'aurora']];

let profile = null;

function sendEvent(name, detail = {}) {
  document.dispatchEvent(new CustomEvent(`puzzle:${name}`, {
    detail
  }));
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

async function api(action, body) {
  const options = { credentials: 'same-origin' };
  if (body) {
    options.method = 'POST';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let data;
  try {
    const response = await fetch(`api.php?action=${action}`, options);
    data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Request failed.');
  } catch (error) {
    throw error instanceof SyntaxError || error instanceof TypeError
      ? new Error('Server unavailable. You can still play, but results will not be saved.')
      : error;
  }
  return data;
}

function cell(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function renderStory() {
  const wins = profile?.games ?? 0;
  const items = story.map(([title, text], index) => {
    const item = document.createElement('li');
    const button = cell('button', `Chapter ${index + 1}: ${title}`);
    const paragraph = cell('p', text);
    paragraph.hidden = true;

    if (index > wins) {
      button.disabled = true;
      button.textContent = `Chapter ${index + 1}: locked (finish ${index - wins} more game${index - wins === 1 ? '' : 's'})`;
    }
    button.addEventListener('click', () => {
      paragraph.hidden = !paragraph.hidden;
    });

    item.append(button, paragraph);
    return item;
  });

  $('#story').replaceChildren(...(profile ? items : [cell('li', 'Sign in to play the story.')]));
}

function renderProfile() {
  $('#auth').hidden = Boolean(profile);
  $('#who').hidden = !profile;

  const wins = profile?.games ?? 0;
  const festive = festiveUnlocks.filter(([needed]) => wins >= needed).pop();
  document.body.dataset.festive = festive ? festive[1] : '';

  const rows = profile ? [
    ['Games finished', profile.games],
    ['Unassisted', profile.clean],
    ['Best time', profile.best_time === null ? '-' : formatTime(profile.best_time)],
    ['Best moves', profile.best_moves ?? '-'],
    ['Adaptive level', profile.level],
    ['Header theme', festive ? festive[1] : 'none yet']
  ] : [];
  $('#stats').replaceChildren(...rows.flatMap(([label, value]) => [cell('dt', label), cell('dd', value)]));

  $('#rewards').replaceChildren(...(profile?.gifts ?? []).map(({ gift, n }) => cell('li', `${gift} × ${n}`)));

  if (profile) $('#who b').textContent = profile.user;
  renderStory();
}

async function loadLeaders() {
  try {
    const { leaders } = await api(`leaders&size=${settings.elements.board_size.value}`);
    $('#leaders').replaceChildren(...leaders.map(row => {
      const tr = document.createElement('tr');
      tr.append(
        cell('td', row.username),
        cell('td', themes[row.theme]?.name ?? row.theme),
        cell('td', row.level),
        cell('td', row.moves),
        cell('td', formatTime(Number(row.duration))),
        cell('td', row.created_at.slice(0, 10))
      );
      return tr;
    }));
  } catch (error) {
    $('#server').textContent = error.message;
  }
}

function celebrate() {
  const icons = ['❄️', '🎁', '⭐', '🎄'];
  for (let i = 0; i < 30; i++) {
    const piece = cell('i', icons[i % icons.length]);
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.animationDelay = `${Math.random()}s`;
    $('#fx').append(piece);
    window.setTimeout(() => piece.remove(), 4500);
  }
}

function updateSettings() {
  const values = Object.fromEntries(new FormData(settings));
  const theme = themes[values.theme] || themes.santa;

  document.body.dataset.theme = theme.css;
  document.body.classList.toggle('night', settings.elements.night.checked);

  board.classList.toggle('no-numbers', !settings.elements.numbers.checked);
  board.style.backgroundImage = `url("${theme.image}")`;

  $('#goal').textContent = `${theme.name} puzzle`;
  $('#festive').textContent = `${values.board_size} × ${values.board_size} puzzle`;

  full.src = theme.image;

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

settings.addEventListener('change', event => {
  updateSettings();
  if (event.target.name === 'board_size') loadLeaders();
});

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

$('#auth').addEventListener('submit', async event => {
  event.preventDefault();
  const action = event.submitter?.value || 'login';

  try {
    ({ profile } = await api(action, Object.fromEntries(new FormData(event.target))));
    event.target.reset();
    $('#server').textContent = '';
    renderProfile();
  } catch (error) {
    $('#server').textContent = error.message;
  }
});

$('#logout').addEventListener('click', async () => {
  try {
    await api('logout', {});
    profile = null;
    $('#server').textContent = '';
    renderProfile();
  } catch (error) {
    $('#server').textContent = error.message;
  }
});

$('#refresh').addEventListener('click', loadLeaders);

document.addEventListener('puzzle:complete', async event => {
  celebrate();
  if (!profile) {
    $('#server').textContent = 'Sign in to save your results and earn gifts.';
    return;
  }

  try {
    const data = await api('result', event.detail);
    profile = data.profile;
    $('#server').textContent = `You earned a gift: ${data.gift}!`;
    renderProfile();
    loadLeaders();
  } catch (error) {
    $('#server').textContent = error.message;
  }
});

$('#time').textContent = '0';
$('#moves').textContent = '0';
$('#status').textContent = 'Choose your settings and shuffle to start.';
$('#server').textContent = '';

preview.disabled = false;

updateSettings();
renderProfile();
loadLeaders();
api('me').then(data => {
  profile = data.profile;
  renderProfile();
}).catch(error => {
  $('#server').textContent = error.message;
});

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
  },

  adaptiveLevel() {
    return profile?.level;
  }
};