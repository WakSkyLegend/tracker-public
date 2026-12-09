// Studio sur téléphone : le planning d'une semaine, jour par jour (lundi → dimanche, heure de
// Paris). Les règles des dates sont celles du Calendrier du Studio.
import { addDays, appointmentTimeLabel, dateInParis, repairCalendar, TYPE_LABELS, weekStart }
  from '../modules/calendrier/model.js';
import { button, el } from './ui.js';
import { openEventSheet } from './event-sheet.js';

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long',
  timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const noon = (date) => new Date(`${date}T12:00:00Z`);

export function weekLabel(first) {
  return `${SHORT.format(noon(first))} – ${SHORT.format(noon(addDays(first, 6)))}`;
}

/** Les rendez-vous de chaque jour ; une Journée OFF n'est pas montrée un jour planifié. */
export function daysOfWeek(events, first) {
  const days = Array.from({ length: 7 }, (_, at) => addDays(first, at));
  const byDay = new Map(days.map((day) => [day, []]));
  for (const event of events) byDay.get(dateInParis(event.startAt))?.push(event);
  return days.map((day) => {
    const list = byDay.get(day).sort((a, b) => a.startAt.localeCompare(b.startAt));
    const planned = list.some((event) => !event.offDay && event.type !== 'note');
    return { day, events: planned ? list.filter((event) => !event.offDay) : list };
  });
}

function eventRow(event, open) {
  const row = button('', () => open(event), 'tel-event');
  row.style.setProperty('--tone', event.offDay ? '#e5484d' : event.color || '#efa750');
  const top = el('div', '', 'tel-event-top');
  top.append(el('span', appointmentTimeLabel(event), 'tel-event-time'),
    el('span', event.offDay ? 'OFF' : TYPE_LABELS[event.type] || '', 'tel-badge'));
  row.append(top, el('strong', event.offDay ? 'Journée OFF' : event.title, 'tel-event-title'));
  const extra = [event.game, event.type === 'note' ? '' : (event.isPublic ? 'Public' : 'Privé')]
    .filter(Boolean).join(' · ');
  if (extra && !event.offDay) row.append(el('small', extra, 'tel-event-extra'));
  return row;
}

export function mountPlanning(host, { sync }) {
  const today = dateInParis();
  let first = weekStart(today);
  const root = el('div', '', 'tel-planning');
  const head = el('div', '', 'tel-weekbar');
  const label = el('strong', '', 'tel-week-label');
  const list = el('div', '', 'tel-days');
  const shift = (count) => { first = addDays(first, count * 7); draw(); };
  head.append(button('‹', () => shift(-1), 'tel-round'), label,
    button('›', () => shift(1), 'tel-round'));
  const back = button('Revenir à cette semaine', () => { first = weekStart(today); draw(); },
    'tel-link tel-today');
  const add = button('+', () => openEventSheet({ sync, date: first <= today
    && today <= addDays(first, 6) ? today : first }), 'tel-fab');
  add.setAttribute('aria-label', 'Ajouter un rendez-vous');
  root.append(head, back, list, add);
  host.replaceChildren(root);

  const open = (event) => openEventSheet({ sync, event });

  function draw() {
    label.textContent = weekLabel(first);
    back.hidden = first === weekStart(today);
    const file = sync.view('calendar');
    let events = [];
    try { events = file ? repairCalendar(file).calendar.events : []; } catch { events = []; }
    list.replaceChildren(...daysOfWeek(events, first).map(({ day, events: items }) => {
      const box = el('section', '', `tel-day${day === today ? ' is-today' : ''}`);
      const title = DAY.format(noon(day));
      const header = el('header', '', 'tel-day-head');
      header.append(el('h3', title.charAt(0).toUpperCase() + title.slice(1)),
        button('+', () => openEventSheet({ sync, date: day }), 'tel-day-add'));
      header.lastChild.setAttribute('aria-label', `Ajouter un rendez-vous le ${title}`);
      box.append(header);
      if (!items.length) box.append(el('p', 'Rien de planifié', 'tel-empty'));
      for (const event of items) box.append(eventRow(event, open));
      return box;
    }));
    if (!file && sync.state().status !== 'busy') {
      list.prepend(el('p', 'Le planning n’est pas encore arrivé : vérifie la connexion, puis '
        + 'touche « Synchroniser » dans Réglages.', 'tel-note'));
    }
  }
  draw();
  return { draw };
}
