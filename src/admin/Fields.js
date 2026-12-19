import { useRef, useState } from 'react';
import defaults from '../content/defaults.json';
import { KEY_LABELS, PATH_LABELS, ITEM_TITLES, ADD_LABELS, HINTS } from './labels';
import ImageField from './ImageField';

// A form that builds itself from whatever is in site.json:
// text -> box, list -> add / remove / reorder, group -> nested fields, photo fields -> uploader.

export const norm = (path) => path.replace(/\[\d+\]/g, '');
const humanize = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
export const labelFor = (path, key) => PATH_LABELS[norm(path)] || KEY_LABELS[key] || humanize(key);

const IMAGE_KEYS = new Set(['img', 'src', 'mapImage']);
const LONG_KEYS = new Set(['desc', 'body', 'text', 'a', 'q', 'subtitle', 'description', 'about']);
const INPUT_TYPES = { phone: 'tel', email: 'email', facebook: 'url', instagram: 'url' };

// What a brand-new list item looks like: same fields as the original content, all empty.
function templateAt(normPath) {
  let node = defaults;
  for (const part of normPath.split('.')) {
    if (Array.isArray(node)) node = node[0];
    node = node ? node[part] : undefined;
  }
  return Array.isArray(node) ? node[0] : node;
}

function blank(node, key) {
  if (Array.isArray(node)) return [];
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, blank(v, k)]));
  if (typeof node === 'number') return key === 'stars' ? 5 : 0;
  return '';
}

let counter = 0;
const uid = () => `i${(counter += 1)}`;

export function Field(props) {
  const { value, name } = props;
  if (Array.isArray(value)) return <ListField {...props} />;
  if (value && typeof value === 'object') return <GroupField {...props} />;
  if (typeof value === 'number') return <NumberField {...props} />;
  if (IMAGE_KEYS.has(name)) {
    return (
      <ImageField id={`f-${props.path}`} label={labelFor(props.path, name)} value={value} onChange={props.onChange} ctx={props.ctx} />
    );
  }
  return <TextField {...props} />;
}

function TextField({ path, name, value, onChange }) {
  const id = `f-${path}`;
  const hint = HINTS[norm(path)];
  const long = LONG_KEYS.has(name) || value.length > 90;
  return (
    <div className="adm-field">
      <label htmlFor={id}>{labelFor(path, name)}</label>
      {long ? (
        <textarea id={id} rows={Math.min(8, Math.max(3, Math.ceil(value.length / 70)))} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type={INPUT_TYPES[name] || 'text'} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {hint && <p className="adm-hint">{hint}</p>}
    </div>
  );
}

function NumberField({ path, name, value, onChange }) {
  const id = `f-${path}`;
  const hint = HINTS[norm(path)];
  return (
    <div className="adm-field">
      <label htmlFor={id}>{labelFor(path, name)}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>{'★'.repeat(n)}{'☆'.repeat(5 - n)} ({n})</option>
        ))}
      </select>
      {hint && <p className="adm-hint">{hint}</p>}
    </div>
  );
}

function GroupField({ path, name, value, onChange, ctx, bare }) {
  const body = Object.keys(value).map((k) => (
    <Field
      key={k}
      name={k}
      path={path ? `${path}.${k}` : k}
      value={value[k]}
      ctx={ctx}
      onChange={(v) => onChange({ ...value, [k]: v })}
    />
  ));
  if (bare) return <>{body}</>;
  return (
    <fieldset className="adm-group">
      <legend>{labelFor(path, name)}</legend>
      {body}
    </fieldset>
  );
}

function ListField({ path, name, value, onChange, ctx }) {
  const np = norm(path);
  const template = templateAt(np);
  const strings = typeof template === 'string';
  const addLabel = ADD_LABELS[np] || 'Add another';

  // Stable ids so an item keeps its open/closed state when moved.
  const ids = useRef(value.map(() => uid()));
  while (ids.current.length < value.length) ids.current.push(uid());
  if (ids.current.length > value.length) ids.current.length = value.length;
  const [justAdded, setJustAdded] = useState(null);

  const add = () => {
    const id = uid();
    ids.current.push(id);
    setJustAdded(id);
    onChange([...value, blank(template, name)]);
  };
  const remove = (i) => {
    if (!window.confirm('Remove this? You can still reload the page to undo before saving.')) return;
    ids.current.splice(i, 1);
    onChange(value.filter((_, j) => j !== i));
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = value.slice();
    [next[i], next[j]] = [next[j], next[i]];
    [ids.current[i], ids.current[j]] = [ids.current[j], ids.current[i]];
    onChange(next);
  };
  const setItem = (i, v) => onChange(value.map((x, j) => (j === i ? v : x)));

  return (
    <div className="adm-list">
      <h4 className="adm-list-title">{labelFor(path, name)}</h4>

      {value.length === 0 && <p className="adm-hint">Nothing here yet.</p>}

      {strings
        ? value.map((v, i) => (
            <div className="adm-row" key={ids.current[i]}>
              <input aria-label={`${labelFor(path, name)} ${i + 1}`} type="text" value={v} onChange={(e) => setItem(i, e.target.value)} />
              <Arrows i={i} n={value.length} move={move} remove={remove} />
            </div>
          ))
        : value.map((item, i) => {
            const id = ids.current[i];
            const title = (ITEM_TITLES[np] && ITEM_TITLES[np](item)) || `Item ${i + 1}`;
            return (
              <ItemCard
                key={id}
                title={title}
                defaultOpen={value.length <= 3 || id === justAdded}
                arrows={<Arrows i={i} n={value.length} move={move} remove={remove} />}
              >
                <GroupField bare path={`${path}[${i}]`} name={name} value={item} ctx={ctx} onChange={(v) => setItem(i, v)} />
              </ItemCard>
            );
          })}

      <button type="button" className="adm-btn adm-btn-add" onClick={add}>+ {addLabel}</button>
    </div>
  );
}

function ItemCard({ title, defaultOpen, arrows, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`adm-item ${open ? 'open' : ''}`}>
      <div className="adm-item-head">
        <button type="button" className="adm-item-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="adm-chev">{open ? '▾' : '▸'}</span>
          <span className="adm-item-title">{title}</span>
        </button>
        {arrows}
      </div>
      {open && <div className="adm-item-body">{children}</div>}
    </div>
  );
}

function Arrows({ i, n, move, remove }) {
  return (
    <span className="adm-arrows">
      <button type="button" className="adm-icon-btn" title="Move up" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
      <button type="button" className="adm-icon-btn" title="Move down" aria-label="Move down" disabled={i === n - 1} onClick={() => move(i, 1)}>↓</button>
      <button type="button" className="adm-icon-btn danger" title="Remove" aria-label="Remove" onClick={() => remove(i)}>🗑</button>
    </span>
  );
}
