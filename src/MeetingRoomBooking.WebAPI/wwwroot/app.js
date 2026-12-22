// Meeting Room Booking — plain-browser client.
//
// Three things worth knowing before changing anything here:
//
//  1. The grid is derived state. It is never edited in place from a user action; a booking, a
//     cancellation and a SignalR event all funnel into `state.slots` and then re-render. That is
//     what keeps an optimistic local change from disagreeing with what the server actually did.
//  2. All instants cross the wire as UTC ISO strings and are only converted to local time for
//     display, matching the API's contract.
//  3. A 409 on booking is an expected answer, not a failure to hide: someone else took the slot
//     first. It is shown as a normal message and the affected room is refreshed.

const DAY_START_HOUR = 8;
const DAY_END_HOUR = 20;
const SLOT_MINUTES = 30;
const TOKEN_KEY = 'mrb.token';

const state = {
  token: null,
  profile: null,
  rooms: [],
  roomId: null,
  day: todayAsInputValue(),
  slots: [],
  connection: null,
  subscribedRoomId: null,
  registering: false,
};

const el = (id) => document.getElementById(id);

// ---------------------------------------------------------------- HTTP

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return null;

  const isJson = (response.headers.get('content-type') || '').includes('json');
  const payload = isJson ? await response.json() : null;

  if (!response.ok) {
    // The API answers with RFC 7807, so `title` / `detail` are always the useful part.
    const problem = payload || {};
    const error = new Error(
      problem.detail || problem.title || 'Request failed (' + response.status + ')');
    error.status = response.status;
    error.problem = problem;
    throw error;
  }

  return payload;
}

// ---------------------------------------------------------------- session

function saveSession(auth) {
  state.token = auth.accessToken;
  state.profile = auth.user;
  localStorage.setItem(TOKEN_KEY, auth.accessToken);
}

function signOut() {
  localStorage.removeItem(TOKEN_KEY);
  state.token = null;
  state.profile = null;

  if (state.connection) {
    state.connection.stop();
    state.connection = null;
    state.subscribedRoomId = null;
  }

  render();
}

async function restoreSession() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return false;

  state.token = token;

  try {
    // Cheapest possible check that the token is still valid and the account still exists.
    state.profile = await api('/api/auth/me');
    return true;
  } catch (ignored) {
    localStorage.removeItem(TOKEN_KEY);
    state.token = null;
    return false;
  }
}

// ---------------------------------------------------------------- rendering

function render() {
  const signedIn = Boolean(state.token && state.profile);

  el('gate').hidden = signedIn;
  el('app').hidden = !signedIn;
  el('session').hidden = !signedIn;

  if (!signedIn) return;

  const name = state.profile.displayName || state.profile.userName;
  el('who').textContent = state.profile.isAdmin ? name + ' (admin)' : name;

  for (const node of document.querySelectorAll('.admin-only')) {
    node.hidden = !state.profile.isAdmin;
  }

  renderRooms();
  renderGrid();
}

function renderRooms() {
  const list = el('rooms');
  list.innerHTML = '';

  if (state.rooms.length === 0) {
    list.innerHTML = '<li class="muted">No rooms yet.</li>';
    return;
  }

  for (const room of state.rooms) {
    const item = document.createElement('li');
    const button = document.createElement('button');

    button.type = 'button';
    button.setAttribute('aria-current', String(room.id === state.roomId));
    button.innerHTML = escapeHtml(room.name)
      + '<span class="meta">' + room.capacity + ' seats'
      + (room.location ? ' &middot; ' + escapeHtml(room.location) : '')
      + '</span>';
    button.addEventListener('click', () => selectRoom(room.id));

    item.append(button);
    list.append(item);
  }
}

function renderGrid() {
  const grid = el('grid');
  const room = state.rooms.find((r) => r.id === state.roomId);

  grid.innerHTML = '';
  el('grid-title').textContent = room ? room.name : 'Pick a room';

  if (!room) {
    el('grid-message').textContent = 'Choose a room to see its day.';
    return;
  }

  el('grid-message').textContent = '';

  const now = Date.now();

  for (const cell of buildDaySlots(state.day)) {
    const taken = state.slots.find(
      (s) => new Date(s.startUtc) < cell.end && new Date(s.endUtc) > cell.start);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slot';

    const label = '<span class="time">' + formatTime(cell.start) + '</span>';

    if (taken) {
      const mine = taken.userId === state.profile.userId;
      button.classList.add(mine ? 'mine' : 'taken');
      button.innerHTML = label + '<span class="who">'
        + (mine ? escapeHtml(taken.title || 'Your booking') : 'Booked')
        + '</span>';

      if (mine) {
        button.title = 'Cancel this booking';
        button.addEventListener('click', () => cancelBooking(taken.bookingId));
      } else {
        button.disabled = true;
      }
    } else if (cell.start.getTime() < now) {
      button.classList.add('free', 'past');
      button.disabled = true;
      button.innerHTML = label + '<span class="who">past</span>';
    } else {
      button.classList.add('free');
      button.innerHTML = label + '<span class="who">free</span>';
      button.addEventListener('click', () => book(cell.start));
    }

    grid.append(button);
  }
}

function renderMyBookings(bookings) {
  const list = el('my-bookings');
  list.innerHTML = '';

  // Status 1 is Confirmed; cancelled bookings are not something to offer actions on.
  const upcoming = bookings
    .filter((b) => b.status === 1)
    .sort((a, b) => new Date(a.startUtc) - new Date(b.startUtc));

  if (upcoming.length === 0) {
    list.innerHTML = '<li class="muted">Nothing booked.</li>';
    return;
  }

  for (const booking of upcoming) {
    const item = document.createElement('li');
    const start = new Date(booking.startUtc);

    const details = document.createElement('div');
    details.innerHTML = escapeHtml(booking.title)
      + '<span class="when">' + escapeHtml(booking.roomName || '')
      + ' &middot; ' + start.toLocaleDateString() + ' ' + formatTime(start) + '</span>';

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'link';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => cancelBooking(booking.id));

    item.append(details, cancel);
    list.append(item);
  }
}

// ---------------------------------------------------------------- actions

async function loadRooms() {
  state.rooms = await api('/api/rooms');

  if (!state.rooms.some((r) => r.id === state.roomId)) {
    state.roomId = state.rooms.length > 0 ? state.rooms[0].id : null;
  }

  renderRooms();
}

async function selectRoom(roomId) {
  state.roomId = roomId;
  renderRooms();

  await loadAvailability();
  await subscribeToRoom(roomId);
}

async function loadAvailability() {
  if (!state.roomId) {
    state.slots = [];
    renderGrid();
    return;
  }

  const window = dayWindow(state.day);

  state.slots = await api('/api/rooms/' + state.roomId + '/availability'
    + '?from=' + encodeURIComponent(window.from)
    + '&to=' + encodeURIComponent(window.to));

  renderGrid();
}

async function loadMyBookings() {
  renderMyBookings(await api('/api/bookings'));
}

async function book(start) {
  const minutes = Number(el('duration').value);
  const end = new Date(start.getTime() + minutes * 60000);

  const title = prompt('What is the meeting?', 'Meeting');
  if (!title) return;

  try {
    await api('/api/bookings', {
      method: 'POST',
      body: {
        roomId: state.roomId,
        title: title,
        startUtc: start.toISOString(),
        endUtc: end.toISOString(),
      },
    });

    toast('Booked ' + formatTime(start) + '-' + formatTime(end) + '.');
    await loadAvailability();
    await loadMyBookings();
  } catch (error) {
    if (error.status === 409) {
      // Someone won the race. Re-read the room so the grid shows who actually has it.
      toast('That slot was just taken by someone else.', true);
      await loadAvailability();
      return;
    }

    toast(error.message, true);
  }
}

async function cancelBooking(bookingId) {
  if (!confirm('Cancel this booking?')) return;

  try {
    await api('/api/bookings/' + bookingId, { method: 'DELETE' });
    toast('Booking cancelled.');
    await loadAvailability();
    await loadMyBookings();
  } catch (error) {
    toast(error.message, true);
  }
}

async function createRoom(event) {
  event.preventDefault();

  try {
    await api('/api/rooms', {
      method: 'POST',
      body: {
        name: el('room-name').value,
        capacity: Number(el('room-capacity').value),
        location: el('room-location').value || null,
      },
    });

    el('room-form').reset();
    el('room-capacity').value = '8';
    toast('Room created.');
    await loadRooms();
  } catch (error) {
    toast(error.message, true);
  }
}

// ---------------------------------------------------------------- real time

async function connectHub() {
  if (state.connection) return;

  const connection = new signalR.HubConnectionBuilder()
    // The token is read on every (re)connect, so a refreshed token is picked up without a reload.
    .withUrl('/hubs/bookings', { accessTokenFactory: () => state.token })
    .withAutomaticReconnect()
    .build();

  connection.on('BookingCreated', applySlot);
  connection.on('BookingUpdated', applySlot);

  connection.on('BookingCancelled', (payload) => {
    if (payload.roomId !== state.roomId) return;

    state.slots = state.slots.filter((s) => s.bookingId !== payload.bookingId);
    renderGrid();
  });

  connection.onreconnected(async () => {
    setLive(true);

    // Group membership does not survive a reconnect, and anything that happened while the
    // connection was down was missed — so re-subscribe and re-read rather than trusting the grid.
    state.subscribedRoomId = null;
    await subscribeToRoom(state.roomId);
    await loadAvailability();
  });

  connection.onreconnecting(() => setLive(false));
  connection.onclose(() => setLive(false));

  await connection.start();
  state.connection = connection;
  setLive(true);
}

function applySlot(slot) {
  if (slot.roomId !== state.roomId) return;

  // Replace rather than append: a reschedule arrives as the same booking at a new time.
  state.slots = state.slots.filter((s) => s.bookingId !== slot.bookingId);
  state.slots.push(slot);
  renderGrid();
}

async function subscribeToRoom(roomId) {
  if (!state.connection || state.connection.state !== 'Connected' || !roomId) return;
  if (state.subscribedRoomId === roomId) return;

  // One room group at a time: a client only renders the room it is looking at, and staying in old
  // groups would mean waking it for traffic it has nowhere to show.
  if (state.subscribedRoomId) {
    await state.connection.invoke('UnsubscribeFromRoom', state.subscribedRoomId);
  }

  await state.connection.invoke('SubscribeToRoom', roomId);
  state.subscribedRoomId = roomId;
}

function setLive(isLive) {
  const badge = el('live');
  badge.textContent = isLive ? 'live' : 'offline';
  badge.className = 'badge ' + (isLive ? 'badge-live' : 'badge-offline');
}

// ---------------------------------------------------------------- helpers

function todayAsInputValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function buildDaySlots(day) {
  const slots = [];
  const parts = day.split('-').map(Number);

  for (let hour = DAY_START_HOUR; hour < DAY_END_HOUR; hour += 1) {
    for (let minute = 0; minute < 60; minute += SLOT_MINUTES) {
      const start = new Date(parts[0], parts[1] - 1, parts[2], hour, minute, 0, 0);
      slots.push({ start: start, end: new Date(start.getTime() + SLOT_MINUTES * 60000) });
    }
  }

  return slots;
}

function dayWindow(day) {
  const parts = day.split('-').map(Number);

  // The whole local day, sent as UTC — the server never sees local time.
  return {
    from: new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).toISOString(),
    to: new Date(parts[0], parts[1] - 1, parts[2] + 1, 0, 0, 0, 0).toISOString(),
  };
}

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

let toastTimer;

function toast(message, isBad) {
  const node = el('toast');
  node.textContent = message;
  node.className = isBad ? 'toast bad' : 'toast';
  node.hidden = false;

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 4000);
}

// ---------------------------------------------------------------- wiring

async function enterApp() {
  render();
  await loadRooms();
  await connectHub();
  await selectRoom(state.roomId);
  await loadMyBookings();
}

el('auth-form').addEventListener('submit', async (event) => {
  event.preventDefault();

  const submit = el('auth-submit');
  const error = el('auth-error');

  submit.disabled = true;
  error.hidden = true;

  try {
    const path = state.registering ? '/api/auth/register' : '/api/auth/login';
    const body = { email: el('email').value, password: el('password').value };

    if (state.registering) {
      body.displayName = el('display-name').value || null;
    }

    saveSession(await api(path, { method: 'POST', body: body }));
    el('auth-form').reset();
    await enterApp();
  } catch (failure) {
    // Identity returns several reasons at once ("password too short", "email taken").
    const reasons = failure.problem ? failure.problem.errors : null;
    error.textContent = Array.isArray(reasons) ? reasons.join(' ') : failure.message;
    error.hidden = false;
  } finally {
    submit.disabled = false;
  }
});

el('auth-switch').addEventListener('click', () => {
  state.registering = !state.registering;

  el('auth-title').textContent = state.registering ? 'Create an account' : 'Sign in';
  el('auth-submit').textContent = state.registering ? 'Register' : 'Sign in';
  el('auth-switch').textContent = state.registering ? 'Sign in' : 'Register';
  el('auth-switch-text').textContent = state.registering ? 'Already registered?' : 'No account yet?';
  el('password').autocomplete = state.registering ? 'new-password' : 'current-password';

  for (const node of document.querySelectorAll('.register-only')) {
    node.hidden = !state.registering;
  }
});

el('sign-out').addEventListener('click', signOut);
el('room-form').addEventListener('submit', createRoom);

el('day').value = state.day;
el('day').addEventListener('change', async (event) => {
  state.day = event.target.value || todayAsInputValue();
  await loadAvailability();
});

el('duration').addEventListener('change', renderGrid);

for (const node of document.querySelectorAll('.register-only')) {
  node.hidden = true;
}

(async () => {
  if (await restoreSession()) {
    await enterApp();
  } else {
    render();
  }
})();
