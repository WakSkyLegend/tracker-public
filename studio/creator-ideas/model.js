import { isHexColor } from "./tag-colors.js";
import { dropTag, putTag } from "./tag-model.js";
import { freezeHeights } from "./fixed-height.js";
export const IDEAS_MAX_BYTES = 512 * 1024;
export const TAG_COLORS = { orange: "Orange", violet: "Violet", bleu: "Bleu", vert: "Vert", rose: "Rose", gris: "Gris" };
export function newIdeaId() { return "idea_" + [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, "0")).join(""); }
const fail = message => { throw new Error(message); };
const text = (value, max, label, required = false) => {
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) fail(`${label} invalide${required ? " ou vide" : ""}.`);
  return value.trim();
};
const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value) ? value : fail("Identifiant invalide.");
export function defaultIdeas() {
  return { schemaVersion: 1, revision: 0, updatedAt: null, columns: [
    { id: "col-ideas", title: "Idées", cards: [],width:300,height:0,stackWith:"" },
    { id: "col-preparation", title: "En préparation", cards: [],width:300,height:0,stackWith:"" },
    { id: "col-ready", title: "Prêt à créer", cards: [],width:300,height:0,stackWith:"" }
  ] };
}
export function normalizeIdeas(value) {
  if (!value || value.schemaVersion !== 1 || !Number.isSafeInteger(value.revision) || value.revision < 0 || value.revision >= Number.MAX_SAFE_INTEGER) fail("Version du tableau invalide.");
  if (!Array.isArray(value.columns) || value.columns.length > 32) fail("Le tableau accepte jusqu’à 32 colonnes.");
  const ids = new Set(); let cardCount = 0;
  const unique = value => { const result = id(value); if (ids.has(result)) fail("Identifiant en double dans le tableau."); ids.add(result); return result; };
  const dimension=(n,min,max,fallback=0)=>Number.isFinite(n)&&n>0?Math.round(Math.max(min,Math.min(max,n))):fallback;
  const columns = value.columns.map(column => {
    if (!column || !Array.isArray(column.cards)) fail("Colonne invalide.");
    const columnId = unique(column.id);
    const cards = column.cards.map(card => {
      if (!card || !Array.isArray(card.tags) || card.tags.length > 10) fail("Une carte accepte jusqu’à 10 tags.");
      if (++cardCount > 500) fail("Le tableau accepte jusqu’à 500 cartes.");
      const names = new Set();
      const tags = card.tags.map(tag => {
        const name = text(tag?.name, 32, "Tag", true), key = name.toLocaleLowerCase("fr");
        if (names.has(key) || !(Object.hasOwn(TAG_COLORS, tag.color) || isHexColor(tag.color))) fail("Tag en double ou couleur invalide.");
        names.add(key); return { name, color: tag.color };
      });
      return { id: unique(card.id), title: text(card.title, 160, "Titre de la carte", true), description: text(card.description, 8000, "Description"), ...(card.width?{width:dimension(card.width,140,1120)}:{}),...(card.height?{height:dimension(card.height,80,1400)}:{}),tags };
    });
    return { id: columnId, title: text(column.title, 80, "Nom de la colonne", true),width:dimension(column.width,240,1200,300),height:dimension(column.height,220,1800),stackWith:column.stackWith? id(column.stackWith):"",...(Number.isFinite(column.x)&&Number.isFinite(column.y)?{x:Math.round(Math.max(0,Math.min(16000,column.x))),y:Math.round(Math.max(0,Math.min(16000,column.y)))}:{}),...(column.archived===true?{archived:true}:{}), cards };
  });
  for(const item of columns){if(!item.stackWith)continue;const visited=new Set([item.id]);let parent=columns.find(c=>c.id===item.stackWith);if(!parent)fail("Le cadre de regroupement n’existe plus.");while(parent.stackWith){if(visited.has(parent.id))fail("Deux cadres ne peuvent pas se contenir mutuellement.");visited.add(parent.id);parent=columns.find(c=>c.id===parent.stackWith);if(!parent)fail("Regroupement invalide.");}if(parent.id===item.id)fail("Un cadre ne peut pas être regroupé sous lui-même.");item.stackWith=parent.id;}
  const result = { schemaVersion: 1, revision: value.revision, updatedAt: typeof value.updatedAt === "string" && Number.isFinite(Date.parse(value.updatedAt)) ? new Date(value.updatedAt).toISOString() : null, columns };
  if (new TextEncoder().encode(JSON.stringify(result)).byteLength > IDEAS_MAX_BYTES) fail("Le tableau est trop volumineux. Raccourcis certaines descriptions.");
  return result;
}
export function arrangeColumn(board,sourceId,targetId,placement='right'){
 const next=structuredClone(board);if(sourceId===targetId)return normalizeIdeas(next);
 const groups=next.columns.filter(c=>!c.stackWith).map(root=>next.columns.filter(c=>c.id===root.id||c.stackWith===root.id));let moved;
 for(const group of groups){const index=group.findIndex(c=>c.id===sourceId);if(index>=0)moved=group.splice(index,1)[0];}
 if(!moved)throw Error('Cadre introuvable.');const remaining=groups.filter(g=>g.length),at=remaining.findIndex(g=>g.some(c=>c.id===targetId));if(at<0)throw Error('Cadre de destination introuvable.');
 if(['left','right'].includes(placement))remaining.splice(at+(placement==='right'?1:0),0,[moved]);else{const target=remaining[at],i=target.findIndex(c=>c.id===targetId);target.splice(i+(placement==='below'?1:0),0,moved);}
 next.columns=remaining.flatMap(group=>group.map((c,i)=>({...c,stackWith:i?group[0].id:''})));return normalizeIdeas(next);
}
export function updateIdeas(board, action) {
  if(action.type==='arrangeColumn')return arrangeColumn(board,action.id,action.targetId,action.placement);
  const next = structuredClone(board);
  const column = columnId => next.columns.find(c => c.id === columnId) ?? fail("Cette colonne n’existe plus.");
  const insert = (array, item, position) => array.splice(Math.max(0, Math.min(array.length, Number.isInteger(position) ? position : array.length)), 0, item);
  switch (action.type) {
    case "addColumn": next.columns.push({ id: action.id, title: action.title, cards: [] }); break;
    case "saveColumn": {const old=next.columns.find(c=>c.id===action.column.id);if(old)Object.assign(old,{title:action.column.title,width:action.column.width,height:action.column.height,stackWith:action.column.stackWith,x:action.column.x,y:action.column.y,archived:action.column.archived});else next.columns.push({...action.column,cards:[]});break;}
    case "positionColumn":Object.assign(column(action.id),{x:action.x,y:action.y,stackWith:""});break;
    case "resizeColumn":Object.assign(column(action.id),{width:action.width,height:action.height});break;
    case "freezeHeights": freezeHeights(next, action.heights); break;
    case "resizeCard":{const card=next.columns.flatMap(c=>c.cards).find(c=>c.id===action.id)??fail("Cette carte n’existe plus.");Object.assign(card,{width:action.width,height:action.height});break;}
    case "renameColumn": column(action.id).title = action.title; break;
    case "removeColumn": next.columns = next.columns.filter(c => c.id !== action.id);for(const item of next.columns)if(item.stackWith===action.id)item.stackWith=""; break;
    case "moveColumn": {
      const from = next.columns.findIndex(c => c.id === action.id);
      if (from < 0) fail("Cette colonne n’existe plus.");
      const [moved] = next.columns.splice(from, 1); insert(next.columns, moved, action.position); break;
    }
    case "saveCard": {
      const target = column(action.columnId);
      for (const list of next.columns) list.cards = list.cards.filter(c => c.id !== action.card.id);
      insert(target.cards, action.card, action.position); break;
    }
    case "moveCard": {
      const card = next.columns.flatMap(c => c.cards).find(c => c.id === action.id) ?? fail("Cette carte n’existe plus.");
      const target = column(action.columnId);
      for (const list of next.columns) list.cards = list.cards.filter(c => c.id !== action.id);
      const before = target.cards.findIndex(c => c.id === action.beforeId);
      insert(target.cards, card, before < 0 ? target.cards.length : before); break;
    }
    case "deleteTag": dropTag(next, action.name); break;
    case "restoreTag": putTag(next, action.name, action.entries); break;
    case "removeCard": for (const list of next.columns) list.cards = list.cards.filter(c => c.id !== action.id); break;
    case "restoreColumn": if (!next.columns.some(c => c.id === action.column.id)) insert(next.columns, action.column, action.position); break;
    case "restoreCard": {
      if (!next.columns.some(c => c.cards.some(card => card.id === action.card.id))) insert(column(action.columnId).cards, action.card, action.position);
      break;
    }
    default: fail("Action inconnue.");
  }
  return normalizeIdeas(next);
}

export function isArchiveColumn(column){return column.archived===true||/^archives?$/i.test(column.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim());}
export function archivedIdeas(board){return board.columns.filter(isArchiveColumn).flatMap(column=>column.cards.map(card=>({columnId:column.id,columnTitle:column.title,card})));}
export function columnPositions(board){let x=0;const positions=new Map();for(const root of board.columns.filter(c=>!c.stackWith)){let y=0,maxWidth=0;for(const column of [root,...board.columns.filter(c=>c.stackWith===root.id)]){const position=Number.isFinite(column.x)&&Number.isFinite(column.y)?{x:column.x,y:column.y}:{x,y};positions.set(column.id,position);y=position.y+(column.height||Math.max(220,110+column.cards.reduce((h,c)=>h+(c.height||145)+10,0)))+18;maxWidth=Math.max(maxWidth,column.width||300);}x+=maxWidth+18;}for(const column of board.columns)if(!positions.has(column.id))positions.set(column.id,{x:column.x||0,y:column.y||0});return positions;}
