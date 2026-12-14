// Modèle de données du calendrier. Format « wsl-calendar-1 », identique à
// l'ancien logiciel : les anciennes sauvegardes .json s'ouvrent sans conversion.
import { studioId } from '../../core/ids.js';

export const ZONE = 'Europe/Paris';
export const DAY_ACCENTS = ['#b7a8e7', '#e8b472', '#9cbfe3', '#c5a4dd', '#dfa4b8', '#91c5bc',
  '#c9bb8b'];
export const PLATFORM_LABELS = {
  youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok', kick: 'Kick',
};
export const TYPE_LABELS = {
  live: 'Live', video: 'Publication vidéo', meeting: 'Rendez-vous', note: 'Note',
};

export const validDate = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;

// (3.124.0) Les formats de date sont fabriqués une seule fois : en fabriquer un à chaque appel
// coûtait 3,8 s de calcul toutes les 30 s sur l'Accueil (un calendrier bien rempli).
const FORMATS = new Map();
function formatOf(options) {
  const key = Object.keys(options).join();
  let format = FORMATS.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, hourCycle: 'h23', ...options });
    FORMATS.set(key, format);
  }
  return format;
}

function parisParts(value, options) {
  const parts = formatOf(options).formatToParts(new Date(value));
  return (type) => parts.find((part) => part.type === type)?.value;
}

export function dateInParis(value = new Date()) {
  const get = parisParts(value, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function parisLocal(value) {
  const get = parisParts(value, {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

// Convertit « 2026-11-15T21:00 » (heure de Paris) en instant UTC. (3.124.0) Les conversions
// déjà faites sont retenues (même réponse, sans recalcul) : la frise de l'Accueil demande les
// mêmes minuits pour chaque rendez-vous.
const INSTANTS = new Map();
export function parisInstant(local) {
  const known = INSTANTS.get(local);
  if (known) return known;
  const value = computeInstant(local);
  if (INSTANTS.size >= 4000) INSTANTS.clear();
  INSTANTS.set(local, value);
  return value;
}

function computeInstant(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) {
    throw new Error('Date et heure invalides.');
  }
  const base = Date.parse(local + 'Z');
  if (!Number.isFinite(base)) throw new Error('Date et heure invalides.');
  let instant = base;
  for (let i = 0; i < 3; i += 1) instant += base - Date.parse(parisLocal(instant) + 'Z');
  if (parisLocal(instant) !== local) {
    throw new Error('Cette heure n’existe pas à Paris lors du changement d’heure.');
  }
  return new Date(instant).toISOString();
}

export function addDays(date, count) {
  if (!validDate(date)) throw new Error('Date invalide.');
  const day = new Date(date + 'T12:00:00Z');
  day.setUTCDate(day.getUTCDate() + count);
  return day.toISOString().slice(0, 10);
}

export function weekStart(date) {
  const day = new Date(date + 'T12:00:00Z');
  return addDays(date, -((day.getUTCDay() + 6) % 7));
}

export const minuteOfDay = (instant) => {
  const local = parisLocal(instant);
  return Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
};

// « Journée OFF » : un rendez-vous de type « meeting » marqué offDay.
export const appointmentKind = (event) => (event.offDay === true ? 'off' : event.type);

export function appointmentTiming(kind, start, end) {
  if (kind === 'off') {
    const day = start.slice(0, 10);
    return {
      type: 'meeting', offDay: true,
      startAt: parisInstant(day + 'T00:00'),
      endAt: parisInstant(addDays(day, 1) + 'T00:00'),
    };
  }
  const startAt = parisInstant(start);
  const endAt = kind === 'video'
    ? new Date(Date.parse(startAt) + 60000).toISOString()
    : parisInstant(end);
  return { type: kind, offDay: false, startAt, endAt };
}

const clock = (value) => new Date(value).toLocaleTimeString('fr-FR', {
  hour: '2-digit', minute: '2-digit', timeZone: ZONE,
});

export function appointmentTimeLabel(event) {
  if (event.offDay) return 'Journée OFF';
  if (event.type === 'video') return 'Publication à ' + clock(event.startAt);
  return clock(event.startAt) + ' – ' + clock(event.endAt);
}
export const timeOnly = clock;

export const CALENDAR_KEY = 'calendar';

export function newCalendar() {
  return { schema: 'wsl-calendar-1', id: 'studio:calendar', updatedAt: null, events: [] };
}

export function newAppointment(date = dateInParis()) {
  return {
    id: 'cal_' + studioId(), title: '', game: '', note: '',
    startAt: parisInstant(date + 'T21:00'), endAt: parisInstant(date + 'T23:00'),
    type: 'live', isPublic: false, platforms: [], color: '#efa750', url: '',
    imageKey: '', imageDim: 0.55,
  };
}

// Les images de rendez-vous arrivent avec une version suivante ; on garde déjà leur lien.
const IMAGE_KEY = /^calendar-event-image:[a-f0-9-]{36}$/;

function cleanEvent(event, seen) {
  if (!event || !/^cal_[a-zA-Z0-9_-]{1,80}$/.test(event.id || '') || seen.has(event.id)) {
    throw new Error('Rendez-vous invalide.');
  }
  seen.add(event.id);
  const type = ['live', 'video', 'note', 'meeting'].includes(event.type) ? event.type : 'live';
  const offDay = type === 'meeting' && event.offDay === true;
  let startAt = new Date(event.startAt).toISOString();
  let endAt;
  if (offDay) {
    ({ startAt, endAt } = appointmentTiming('off', dateInParis(startAt)));
  } else {
    endAt = type === 'video'
      ? new Date(Date.parse(startAt) + 60000).toISOString()
      : new Date(event.endAt).toISOString();
  }
  if (endAt <= startAt || Date.parse(endAt) - Date.parse(startAt) > 7 * 86400000) {
    throw new Error('La fin doit suivre le début, dans les sept jours.');
  }
  const title = String(event.title || '').trim();
  const note = String(event.note || '');
  const game = String(event.game || '').trim();
  if (!title || title.length > 160 || note.length > 8000 || game.length > 100) {
    throw new Error('Titre, jeu ou note trop longs.');
  }
  let url = '';
  if (event.url) {
    const parsed = new URL(event.url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      throw new Error('Utilise une adresse HTTPS pour le rendez-vous.');
    }
    url = parsed.href;
  }
  if (event.seriesId !== undefined && !/^cs_[a-zA-Z0-9_-]{1,80}$/.test(event.seriesId)) {
    throw new Error('Série de rendez-vous invalide.');
  }
  return {
    id: event.id, title, game, note, startAt, endAt, type,
    ...(offDay ? { offDay: true } : {}),
    ...(event.seriesId ? { seriesId: event.seriesId } : {}),
    isPublic: type !== 'note' && event.isPublic === true,
    platforms: offDay ? [] : [...new Set(
      (event.platforms || []).filter((p) => Object.hasOwn(PLATFORM_LABELS, p)),
    )],
    color: /^#[a-f0-9]{6}$/i.test(event.color) ? event.color : '#efa750',
    url, imageKey: IMAGE_KEY.test(event.imageKey || '') ? event.imageKey : '',
    imageDim: Number.isFinite(event.imageDim) ? Math.min(1, Math.max(0, event.imageDim)) : 0.55,
  };
}

// Un créateur qui répète des lives chaque jour pendant des années dépasse vite 1 500 dates.
export const MAX_EVENTS = 20000;

function checkShape(value) {
  if (!value || value.schema !== 'wsl-calendar-1' || !Array.isArray(value.events)
    || value.events.length > MAX_EVENTS) {
    throw new Error('Calendrier invalide.');
  }
}

// Lecture indulgente : un rendez-vous abîmé ne fait pas perdre tous les autres.
// Les rendez-vous refusés sont rendus à part (`skipped`) pour être mis de côté, jamais jetés.
export function repairCalendar(value) {
  checkShape(value);
  const seen = new Set();
  const events = [];
  const skipped = [];
  for (const event of value.events) {
    try {
      events.push(cleanEvent(event, seen));
    } catch (error) {
      skipped.push({ reason: error.message, event });
    }
  }
  const calendar = { schema: 'wsl-calendar-1', id: 'studio:calendar',
    updatedAt: value.updatedAt || null, events };
  return { calendar, skipped };
}

export function normalizeCalendar(value) {
  checkShape(value);
  const seen = new Set();
  return {
    schema: 'wsl-calendar-1', id: 'studio:calendar', updatedAt: value.updatedAt || null,
    events: value.events.map((event) => cleanEvent(event, seen)),
  };
}
