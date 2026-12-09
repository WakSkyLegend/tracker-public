// Studio sur téléphone : ajouter, modifier ou retirer un rendez-vous. Le rendez-vous est vérifié
// par les règles du Calendrier AVANT d'être gardé (checkEvent) : rien d'invalide ne part en ligne.
import { addDays, dateInParis, newAppointment, parisInstant, parisLocal, PLATFORM_LABELS }
  from '../modules/calendrier/model.js';
import { checkEvent } from './ops.js';
import { button, confirmIn, el, errorText, field, input, openSheet, select, toast, toggle }
  from './ui.js';

const KINDS = [['live', 'Live'], ['video', 'Publication vidéo'], ['meeting', 'Rendez-vous'],
  ['off', 'Journée OFF'], ['note', 'Note']];

/** Début et fin des champs (heure de Paris) ; une fin « avant » le début = le lendemain. */
export function timingFrom({ kind, date, start, end }) {
  if (kind === 'off') {
    return { type: 'meeting', offDay: true, startAt: parisInstant(`${date}T00:00`),
      endAt: parisInstant(`${addDays(date, 1)}T00:00`) };
  }
  const startAt = parisInstant(`${date}T${start}`);
  if (kind === 'video') {
    return { type: 'video', startAt, endAt: new Date(Date.parse(startAt) + 60000).toISOString() };
  }
  const endDay = end <= start ? addDays(date, 1) : date;
  return { type: kind, startAt, endAt: parisInstant(`${endDay}T${end}`) };
}

export function openEventSheet({ sync, event = null, date = dateInParis() }) {
  const base = event ? structuredClone(event) : newAppointment(date);
  const kind = base.offDay ? 'off' : base.type;
  const startLocal = parisLocal(base.startAt);
  const sheet = openSheet(event ? 'Modifier le rendez-vous' : 'Nouveau rendez-vous');
  const form = el('form', '', 'tel-form');
  const title = input(base.offDay ? '' : base.title, { maxlength: '160', autocomplete: 'off',
    placeholder: 'Ex. Live Fortnite' });
  const type = select(KINDS, kind);
  const day = input(startLocal.slice(0, 10), { type: 'date' });
  const start = input(startLocal.slice(11, 16), { type: 'time' });
  const end = input(parisLocal(base.endAt).slice(11, 16), { type: 'time' });
  const game = input(base.game, { maxlength: '100', placeholder: 'Jeu (facultatif)' });
  const note = input(base.note, { tag: 'textarea', rows: '3', maxlength: '8000' });
  const pub = toggle('Visible dans le planning public', base.isPublic);
  const platforms = el('div', '', 'tel-chips');
  const chosen = new Set(base.platforms);
  for (const [key, label] of Object.entries(PLATFORM_LABELS)) {
    const chip = button(label, () => {
      if (chosen.has(key)) chosen.delete(key); else chosen.add(key);
      chip.classList.toggle('is-on', chosen.has(key));
    }, `tel-chip${chosen.has(key) ? ' is-on' : ''}`);
    chip.setAttribute('aria-pressed', String(chosen.has(key)));
    platforms.append(chip);
  }
  const times = el('div', '', 'tel-row');
  const startBox = field('Début', start);
  const endBox = field('Fin', end);
  times.append(startBox, endBox);
  const platformBox = field('Plateformes', platforms);
  const titleBox = field('Titre', title);
  const problem = el('p', '', 'tel-error');
  problem.setAttribute('role', 'alert');
  const shape = () => {
    const value = type.value;
    titleBox.hidden = value === 'off';
    times.hidden = value === 'off';
    endBox.hidden = value === 'video';
    platformBox.hidden = value === 'off' || value === 'note';
    pub.box.hidden = value === 'note';
  };
  type.addEventListener('change', shape);
  shape();

  const save = button(event ? 'Enregistrer' : 'Ajouter', null, 'tel-primary');
  save.type = 'submit';
  const actions = el('div', '', 'tel-actions');
  actions.append(save);
  if (event) {
    actions.append(button('Retirer', () => confirmIn(form, 'Retirer ce rendez-vous ? Il ira '
      + 'dans la corbeille du Calendrier (récupérable sur le PC).', 'Retirer', () => {
      sync.queue('calendar', { kind: 'event-remove', id: event.id });
      sheet.close();
      toast('Rendez-vous retiré', { label: 'Annuler',
        run: () => sync.queue('calendar', { kind: 'event-put', event }) });
    }), 'tel-ghost tel-danger-text'));
  }
  form.append(titleBox, field('Type', type), field('Jour', day), times, field('Jeu', game),
    platformBox, pub.box, field('Note', note), problem, actions);
  form.addEventListener('submit', (submit) => {
    submit.preventDefault();
    problem.textContent = '';
    try {
      const timing = timingFrom({ kind: type.value, date: day.value, start: start.value,
        end: end.value });
      const next = { ...base, ...timing, title: type.value === 'off' ? 'Journée OFF'
        : title.value.trim(), game: game.value.trim(), note: note.value,
      isPublic: type.value !== 'note' && pub.input.checked,
      platforms: ['off', 'note'].includes(type.value) ? [] : [...chosen] };
      if (!timing.offDay) delete next.offDay;
      if (!next.title) throw new Error('Donne un titre au rendez-vous.');
      const checked = checkEvent(next);
      sync.queue('calendar', { kind: 'event-put', event: checked });
      sheet.close();
      toast(event ? 'Rendez-vous modifié' : 'Rendez-vous ajouté');
    } catch (error) {
      problem.textContent = errorText(error, 'Ce rendez-vous ne peut pas être enregistré.');
    }
  });
  sheet.body.append(form);
  if (!event) title.focus();
}
