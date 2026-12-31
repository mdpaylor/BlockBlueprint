import { ChevronRight, Copy, FolderOpen, FolderPlus, Pencil, Plus, Trash2 } from "lucide-react";
import type { ComponentSummary } from "../../types/componentTypes";
import { ancestors, canDuplicate, type ComponentIndex } from "../../utils/componentTree";
import { formatDate } from "../../utils/formatDate";
import ActionMenu, { type ActionMenuItem } from "../shared/ActionMenu";
import ComponentIcon from "./ComponentIcon";
import ComponentTags from "./ComponentTags";

type ComponentContentsPanelProps = {
  experienceTitle: string;
  index: ComponentIndex;
  /** "folder": the children of `folder` (null = top level). "results": filter matches. */
  mode: "folder" | "results";
  folder: ComponentSummary | null;
  items: ComponentSummary[];
  view: "grid" | "list";
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  onCreate: (parentId: number | null) => void;
  onEdit: (component: ComponentSummary) => void;
  onDuplicate: (component: ComponentSummary) => void;
  onDelete: (component: ComponentSummary) => void;
};

/** Middle panel: what's inside the current folder, or the filter results. */
function ComponentContentsPanel({
  experienceTitle,
  index,
  mode,
  folder,
  items,
  view,
  selectedId,
  onSelect,
  onCreate,
  onEdit,
  onDuplicate,
  onDelete,
}: ComponentContentsPanelProps) {
  const isResults = mode === "results";
  const heading = isResults ? "Results" : (folder?.title ?? experienceTitle);
  const parentId = folder?.id ?? null;

  const menuItems: ActionMenuItem[] = [
    { label: "New component here", icon: FolderPlus, onSelect: () => onCreate(parentId) },
  ];
  if (folder && !isResults) {
    menuItems.push({ label: "Edit", icon: Pencil, onSelect: () => onEdit(folder) });
    if (canDuplicate(folder)) {
      menuItems.push({ label: "Duplicate", icon: Copy, onSelect: () => onDuplicate(folder) });
    }
    if (folder.deletable) {
      menuItems.push({ label: "Delete", icon: Trash2, onSelect: () => onDelete(folder), danger: true });
    }
  }

  const pathOf = (component: ComponentSummary) =>
    ancestors(index, component.id).map((a) => a.title).join(" › ");

  return (
    <section className="comp-panel comp-contents" aria-label={`${heading} contents`}>
      <div className="comp-panel-header">
        <div className="comp-panel-heading">
          <h2 className="comp-panel-title">
            {heading} <span className="comp-panel-count">({items.length})</span>
          </h2>
          {isResults ? (
            <p className="comp-breadcrumb">Components matching your filters</p>
          ) : (
            <nav className="comp-breadcrumb" aria-label="Folder path">
              <FolderOpen size={16} aria-hidden="true" />
              <button type="button" className="comp-crumb" onClick={() => onSelect(null)}>
                {experienceTitle}
              </button>
              {folder &&
                [...ancestors(index, folder.id), folder].map((crumb) => (
                  <span key={crumb.id} className="comp-crumb-part">
                    <ChevronRight size={14} aria-hidden="true" />
                    <button
                      type="button"
                      className="comp-crumb"
                      aria-current={crumb.id === folder.id ? "location" : undefined}
                      onClick={() => onSelect(crumb.id)}
                    >
                      {crumb.title}
                    </button>
                  </span>
                ))}
            </nav>
          )}
        </div>
        <ActionMenu label={heading} items={menuItems} />
      </div>

      <div className="comp-panel-body">
        {items.length === 0 ? (
          <div className="comp-panel-empty">
            {isResults ? (
              <>
                <span className="exp-state-title">No components match your filters</span>
                <span>Try a different search, type or category.</span>
              </>
            ) : (
              <>
                <span className="exp-state-title">
                  {folder ? `${folder.title} is empty` : "No components yet"}
                </span>
                <span>
                  {folder
                    ? "Add a script, module or folder inside it."
                    : "Start mapping your experience, e.g. Workspace or ServerScriptService."}
                </span>
                <button type="button" className="exp-new-button" onClick={() => onCreate(parentId)}>
                  <Plus size={18} />
                  New Component
                </button>
              </>
            )}
          </div>
        ) : view === "list" ? (
          <table className="comp-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Type</th>
                <th scope="col">Tags</th>
                <th scope="col" className="comp-col-updated">Last Updated</th>
              </tr>
            </thead>
            <tbody>
              {items.map((component) => (
                <tr
                  key={component.id}
                  className={component.id === selectedId ? "selected" : undefined}
                  onClick={() => onSelect(component.id)}
                >
                  <td>
                    <button
                      type="button"
                      className="comp-row-name"
                      aria-current={component.id === selectedId ? "true" : undefined}
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(component.id);
                      }}
                    >
                      <ComponentIcon type={component.type} size={20} />
                      <span className="comp-row-text">
                        <span className="comp-row-title">{component.title}</span>
                        {isResults && pathOf(component) && (
                          <span className="comp-row-path">{pathOf(component)}</span>
                        )}
                      </span>
                    </button>
                  </td>
                  <td>
                    <span className="comp-type-pill">{component.type}</span>
                  </td>
                  <td>
                    <ComponentTags tags={component.tags} max={2} />
                  </td>
                  <td className="comp-col-updated">
                    <time dateTime={component.lastUpdated}>{formatDate(component.lastUpdated)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <ul className="comp-tiles">
            {items.map((component) => (
              <li key={component.id}>
                <button
                  type="button"
                  className={`comp-tile${component.id === selectedId ? " selected" : ""}`}
                  aria-current={component.id === selectedId ? "true" : undefined}
                  onClick={() => onSelect(component.id)}
                >
                  <ComponentIcon type={component.type} size={32} className="comp-icon comp-tile-icon" />
                  <span className="comp-tile-title">{component.title}</span>
                  {isResults && pathOf(component) && (
                    <span className="comp-row-path">{pathOf(component)}</span>
                  )}
                  <span className="comp-type-pill">{component.type}</span>
                  <span className="comp-tile-meta">
                    {component.childCount > 0
                      ? `${component.childCount} ${component.childCount === 1 ? "item" : "items"} · `
                      : ""}
                    {formatDate(component.lastUpdated)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isResults && items.length > 0 && (
        <button type="button" className="comp-panel-footer comp-add-button" onClick={() => onCreate(parentId)}>
          <Plus size={18} />
          New Component
        </button>
      )}
    </section>
  );
}

export default ComponentContentsPanel;
