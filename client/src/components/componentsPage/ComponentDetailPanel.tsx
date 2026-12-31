import { useState, type FormEvent } from "react";
import { Check, ChevronRight, Clock, Copy, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import type {
  ComponentDetail,
  ComponentFunction,
  ComponentSummary,
  RelationshipType,
} from "../../types/componentTypes";
import type { ValidationErrorResponse } from "../../types/experienceTypes";
import {
  createComponentFunction,
  createComponentLink,
  deleteComponentFunction,
  deleteComponentLink,
  updateComponentFunction,
} from "../../services/componentApi";
import {
  COMPONENT_STATUS_DISPLAY,
  RELATIONSHIP_DISPLAY,
  RELATIONSHIP_TYPES,
} from "../../utils/componentStatus";
import { componentTypeName } from "../../utils/componentTypeLabel";
import { formatDateTime } from "../../utils/formatDate";
import ActionMenu, { type ActionMenuItem } from "../shared/ActionMenu";
import ComponentIcon from "./ComponentIcon";
import ComponentTags from "./ComponentTags";

const FUNCTIONS_PREVIEW = 4;
const LINKS_PREVIEW = 3;

type ComponentDetailPanelProps = {
  experienceId: number;
  experienceTitle: string;
  detail: ComponentDetail;
  /** Every component, for the "Link component" picker. */
  allComponents: ComponentSummary[];
  onSelect: (id: number) => void;
  onEdit: () => void;
  /** Left out for components that can't be duplicated (Roblox services). */
  onDuplicate?: () => void;
  /** Left out for core components, which can't be deleted. */
  onDelete?: () => void;
  /** Call after a function or link changed, so the page reloads. */
  onChanged: () => void;
};

/** The first field error from a 400 response, or a fallback message. */
async function errorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 400) {
    try {
      const data = (await response.json()) as ValidationErrorResponse;
      const first = data?.errors && Object.values(data.errors)[0];
      if (first) return first;
    } catch {
      /* not JSON */
    }
  }
  if (response.status === 404) return "This component no longer exists.";
  return fallback;
}

/** Functions in tree order (parents before children) with their nesting depth. */
function orderFunctions(functions: ComponentFunction[]): { fn: ComponentFunction; depth: number }[] {
  const ids = new Set(functions.map((f) => f.id));
  const childrenOf = new Map<number | null, ComponentFunction[]>();
  for (const fn of functions) {
    const parent = fn.parentFunctionId !== null && ids.has(fn.parentFunctionId) ? fn.parentFunctionId : null;
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), fn]);
  }

  const ordered: { fn: ComponentFunction; depth: number }[] = [];
  const visit = (parent: number | null, depth: number) => {
    for (const fn of childrenOf.get(parent) ?? []) {
      ordered.push({ fn, depth });
      visit(fn.id, depth + 1);
    }
  };
  visit(null, 0);
  return ordered;
}

/** Right panel: everything about the selected component. */
function ComponentDetailPanel({
  experienceId,
  experienceTitle,
  detail,
  allComponents,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  onChanged,
}: ComponentDetailPanelProps) {
  const status = COMPONENT_STATUS_DISPLAY[detail.status];

  const menuItems: ActionMenuItem[] = [{ label: "Edit", icon: Pencil, onSelect: onEdit }];
  if (onDuplicate) menuItems.push({ label: "Duplicate", icon: Copy, onSelect: onDuplicate });
  if (onDelete) menuItems.push({ label: "Delete", icon: Trash2, onSelect: onDelete, danger: true });

  return (
    <section className="comp-panel comp-detail" aria-label={`${detail.title} details`}>
      <div className="comp-detail-header">
        <span className="comp-detail-icon">
          <ComponentIcon type={detail.type} size={30} />
        </span>
        <div className="comp-detail-heading">
          <h2 className="comp-detail-title">{detail.title}</h2>
          <p className="comp-detail-path">
            {[experienceTitle, ...detail.breadcrumb.map((crumb) => crumb.title)].map((title, i) => (
              <span key={i} className="comp-crumb-part">
                {i > 0 && <ChevronRight size={12} aria-hidden="true" />}
                {title}
              </span>
            ))}
          </p>
        </div>
        <ActionMenu label={detail.title} items={menuItems} />
      </div>

      <div className="comp-panel-body comp-detail-body">
        <div className="comp-detail-pills">
          <span className="comp-type-pill comp-type-pill--lg">
            <ComponentIcon type={detail.type} size={14} />
            {detail.type}
          </span>
          <span
            className="comp-status-pill"
            style={{ color: status.color, borderColor: status.color, background: `${status.color}1f` }}
          >
            <span className="comp-status-dot" style={{ background: status.color }} />
            {status.label}
          </span>
        </div>

        <div className="comp-detail-section">
          <h3>Description</h3>
          {detail.description ? (
            <p className="comp-detail-description">{detail.description}</p>
          ) : (
            <p className="comp-muted">No description yet.</p>
          )}
        </div>

        <div className="comp-detail-section">
          <h3>Tags</h3>
          {detail.tags.length > 0 ? (
            <ComponentTags tags={detail.tags} />
          ) : (
            <p className="comp-muted">No tags yet.</p>
          )}
        </div>

        <FunctionsSection
          experienceId={experienceId}
          detail={detail}
          onChanged={onChanged}
        />

        <LinksSection
          experienceId={experienceId}
          detail={detail}
          allComponents={allComponents}
          onSelect={onSelect}
          onChanged={onChanged}
        />
      </div>

      <div className="comp-panel-footer comp-detail-updated">
        <Clock size={18} aria-hidden="true" />
        <span>Last Updated</span>
        <time dateTime={detail.lastUpdated}>{formatDateTime(detail.lastUpdated)}</time>
      </div>
    </section>
  );
}

// ---------- Functions ----------

type SectionProps = {
  experienceId: number;
  detail: ComponentDetail;
  onChanged: () => void;
};

function FunctionsSection({ experienceId, detail, onChanged }: SectionProps) {
  const [showAll, setShowAll] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ordered = orderFunctions(detail.functions);
  const shown = showAll ? ordered : ordered.slice(0, FUNCTIONS_PREVIEW);

  async function run(request: () => Promise<Response>, fallback: string): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const response = await request();
      if (response.ok) {
        onChanged();
        return true;
      }
      setError(await errorMessage(response, fallback));
    } catch (e) {
      console.error(fallback, e);
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
    return false;
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (busy || !newTitle.trim()) return;
    const ok = await run(
      () =>
        createComponentFunction(experienceId, detail.id, {
          title: newTitle.trim(),
          description: null,
          parentFunctionId: null,
        }),
      "Couldn't add the function.",
    );
    if (ok) {
      setNewTitle("");
      setIsAdding(false);
      setShowAll(true);
    }
  }

  async function handleRename(event: FormEvent, fn: ComponentFunction) {
    event.preventDefault();
    if (busy) return;
    const title = editTitle.trim();
    if (!title || title === fn.title) {
      setEditingId(null);
      return;
    }
    // PUT replaces every field, so send the current description and parent too.
    const ok = await run(
      () =>
        updateComponentFunction(experienceId, detail.id, fn.id, {
          title,
          description: fn.description,
          parentFunctionId: fn.parentFunctionId,
        }),
      "Couldn't rename the function.",
    );
    if (ok) setEditingId(null);
  }

  function handleRemove(fn: ComponentFunction) {
    if (busy) return;
    void run(() => deleteComponentFunction(experienceId, detail.id, fn.id), "Couldn't remove the function.");
  }

  return (
    <div className="comp-detail-section">
      <div className="comp-detail-section-head">
        <h3>Functions ({detail.functions.length})</h3>
        {ordered.length > FUNCTIONS_PREVIEW && (
          <button type="button" className="comp-link-button" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show Less" : "View All"}
          </button>
        )}
      </div>

      {ordered.length === 0 && !isAdding && <p className="comp-muted">No functions yet.</p>}

      {shown.length > 0 && (
        <ul className="comp-fn-list">
          {shown.map(({ fn, depth }) => (
            <li key={fn.id} className="comp-fn-row" style={{ paddingLeft: depth * 16 }}>
              <span className="comp-fn-symbol" aria-hidden="true">ƒ</span>
              {editingId === fn.id ? (
                <form className="comp-inline-form" onSubmit={(event) => handleRename(event, fn)}>
                  <input
                    value={editTitle}
                    maxLength={255}
                    autoFocus
                    aria-label={`Rename ${fn.title}`}
                    onChange={(event) => setEditTitle(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.stopPropagation();
                        setEditingId(null);
                      }
                    }}
                  />
                  <button type="submit" className="comp-icon-button" aria-label="Save" disabled={busy}>
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    className="comp-icon-button"
                    aria-label="Cancel"
                    onClick={() => setEditingId(null)}
                  >
                    <X size={16} />
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="comp-fn-title"
                    title={fn.description ?? "Click to rename"}
                    onClick={() => {
                      setEditingId(fn.id);
                      setEditTitle(fn.title);
                      setError(null);
                    }}
                  >
                    {fn.title}
                  </button>
                  <button
                    type="button"
                    className="comp-icon-button comp-row-remove"
                    aria-label={`Remove ${fn.title}`}
                    onClick={() => handleRemove(fn)}
                    disabled={busy}
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {isAdding ? (
        <form className="comp-inline-form comp-inline-form--add" onSubmit={handleAdd}>
          <input
            value={newTitle}
            maxLength={255}
            autoFocus
            placeholder="e.g. SpawnCustomer()"
            aria-label="New function name"
            onChange={(event) => setNewTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                setIsAdding(false);
              }
            }}
          />
          <button type="submit" className="exp-btn exp-btn-primary" disabled={busy || !newTitle.trim()}>
            Add
          </button>
          <button type="button" className="exp-btn exp-btn-secondary" onClick={() => setIsAdding(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <button
          type="button"
          className="comp-link-button comp-add-inline"
          onClick={() => {
            setIsAdding(true);
            setError(null);
          }}
        >
          <Plus size={15} />
          Add function
        </button>
      )}

      {error && <p className="exp-field-error" role="alert">{error}</p>}
    </div>
  );
}

// ---------- Links ----------

type LinksSectionProps = SectionProps & {
  allComponents: ComponentSummary[];
  onSelect: (id: number) => void;
};

function LinksSection({ experienceId, detail, allComponents, onSelect, onChanged }: LinksSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [targetId, setTargetId] = useState("");
  const [relationship, setRelationship] = useState<RelationshipType>("USES");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = showAll ? detail.links : detail.links.slice(0, LINKS_PREVIEW);
  const candidates = allComponents
    .filter((c) => c.id !== detail.id)
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));

  async function handleLink(event: FormEvent) {
    event.preventDefault();
    if (busy || !targetId) return;
    setBusy(true);
    setError(null);
    try {
      const response = await createComponentLink(experienceId, detail.id, {
        toComponentId: Number(targetId),
        relationshipType: relationship,
      });
      if (response.ok) {
        setIsLinking(false);
        setTargetId("");
        setShowAll(true);
        onChanged();
      } else if (response.status === 409) {
        setError("These components are already linked this way.");
      } else {
        setError(await errorMessage(response, "Couldn't link the component."));
      }
    } catch (e) {
      console.error("Error linking component", e);
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(linkId: number) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await deleteComponentLink(experienceId, detail.id, linkId);
      // 404: already gone, which is what the user wanted.
      if (response.ok || response.status === 404) onChanged();
      else setError("Couldn't remove the link.");
    } catch (e) {
      console.error("Error removing link", e);
      setError("Couldn't reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="comp-detail-section">
      <div className="comp-detail-section-head">
        <h3>Linked Components ({detail.links.length})</h3>
        {detail.links.length > LINKS_PREVIEW && (
          <button type="button" className="comp-link-button" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Show Less" : "View All"}
          </button>
        )}
      </div>

      {detail.links.length === 0 && !isLinking && <p className="comp-muted">No linked components yet.</p>}

      {shown.length > 0 && (
        <ul className="comp-link-list">
          {shown.map((link) => {
            const relation = RELATIONSHIP_DISPLAY[link.relationshipType];
            return (
              <li key={link.id} className="comp-link-row">
                <ComponentIcon type={link.component.type} size={20} />
                <span className="comp-link-text">
                  <span className="comp-link-title">
                    {link.component.title}
                    <span className="comp-link-type"> ({componentTypeName(link.component.type)})</span>
                  </span>
                  <span className="comp-link-relation">
                    {link.direction === "OUTGOING" ? relation.outgoing : relation.incoming}
                  </span>
                </span>
                <button
                  type="button"
                  className="comp-icon-button comp-row-remove"
                  aria-label={`Remove link to ${link.component.title}`}
                  onClick={() => handleRemove(link.id)}
                  disabled={busy}
                >
                  <Trash2 size={15} />
                </button>
                <button
                  type="button"
                  className="comp-icon-button"
                  aria-label={`Open ${link.component.title}`}
                  onClick={() => onSelect(link.component.id)}
                >
                  <ExternalLink size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {isLinking ? (
        <form className="comp-link-form" onSubmit={handleLink}>
          <select
            value={relationship}
            aria-label="Relationship"
            onChange={(event) => setRelationship(event.target.value as RelationshipType)}
          >
            {RELATIONSHIP_TYPES.map((type) => (
              <option key={type} value={type}>
                {RELATIONSHIP_DISPLAY[type].outgoing}
              </option>
            ))}
          </select>
          <select
            value={targetId}
            aria-label="Component to link"
            autoFocus
            onChange={(event) => setTargetId(event.target.value)}
          >
            <option value="">Choose a component…</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({componentTypeName(c.type)})
              </option>
            ))}
          </select>
          <div className="comp-link-form-actions">
            <button type="submit" className="exp-btn exp-btn-primary" disabled={busy || !targetId}>
              Link
            </button>
            <button type="button" className="exp-btn exp-btn-secondary" onClick={() => setIsLinking(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="comp-link-button comp-add-inline"
          onClick={() => {
            setIsLinking(true);
            setError(null);
          }}
          disabled={candidates.length === 0}
          title={candidates.length === 0 ? "Add another component to link to" : undefined}
        >
          <Plus size={15} />
          Link component
        </button>
      )}

      {error && <p className="exp-field-error" role="alert">{error}</p>}
    </div>
  );
}

export default ComponentDetailPanel;
