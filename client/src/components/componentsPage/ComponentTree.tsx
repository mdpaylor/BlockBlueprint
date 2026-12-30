import { useState } from "react";
import { ChevronDown, ChevronRight, Box } from "lucide-react";
import type { ComponentSummary } from "../../types/componentTypes";
import { treeComparator, type ComponentIndex } from "../../utils/componentTree";
import ComponentIcon from "./ComponentIcon";

type ComponentTreeProps = {
  experienceTitle: string;
  index: ComponentIndex;
  /** Components to show while filtering (matches + ancestors); null = show all. */
  visibleIds: Set<number> | null;
  /** The filter matches themselves; their ancestors are shown dimmed. */
  matchIds: Set<number> | null;
  selectedId: number | null;
  expandedIds: Set<number>;
  onToggle: (id: number) => void;
  onSelect: (id: number | null) => void;
};

/** Left panel: the experience's components as a collapsible tree. */
function ComponentTree({
  experienceTitle,
  index,
  visibleIds,
  matchIds,
  selectedId,
  expandedIds,
  onToggle,
  onSelect,
}: ComponentTreeProps) {
  const [rootOpen, setRootOpen] = useState(true);
  const isFiltering = visibleIds !== null;

  function visibleChildren(parentId: number | null): ComponentSummary[] {
    return (index.childrenOf.get(parentId) ?? [])
      .filter((child) => !visibleIds || visibleIds.has(child.id))
      .sort(treeComparator);
  }

  function renderNodes(parentId: number | null) {
    const children = visibleChildren(parentId);
    if (children.length === 0) return null;

    return (
      <ul className="comp-tree-list" role="group">
        {children.map((component) => {
          const hasChildren = visibleChildren(component.id).length > 0;
          // While filtering, everything that's shown is expanded.
          const isOpen = hasChildren && (isFiltering || expandedIds.has(component.id));
          const isSelected = component.id === selectedId;
          const isDimmed = matchIds !== null && !matchIds.has(component.id);

          return (
            <li key={component.id} role="treeitem" aria-expanded={hasChildren ? isOpen : undefined}
                aria-selected={isSelected}>
              <div className={`comp-tree-row${isSelected ? " selected" : ""}`}>
                {hasChildren ? (
                  <button
                    type="button"
                    className="comp-tree-toggle"
                    aria-label={`${isOpen ? "Collapse" : "Expand"} ${component.title}`}
                    onClick={() => onToggle(component.id)}
                    disabled={isFiltering}
                  >
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                ) : (
                  <span className="comp-tree-toggle-spacer" aria-hidden="true" />
                )}
                <button
                  type="button"
                  className={`comp-tree-item${isDimmed ? " dimmed" : ""}`}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelect(component.id)}
                >
                  <ComponentIcon type={component.type} size={20} />
                  <span className="comp-tree-title">{component.title}</span>
                </button>
              </div>
              {isOpen && renderNodes(component.id)}
            </li>
          );
        })}
      </ul>
    );
  }

  const topLevel = visibleChildren(null);

  return (
    <section className="comp-panel comp-tree" aria-label="Project structure">
      <h2 className="comp-panel-title">Project Structure</h2>

      <div className="comp-panel-body comp-tree-scroll" role="tree" aria-label={experienceTitle}>
        <div className={`comp-tree-row comp-tree-root${selectedId === null ? " selected" : ""}`}>
          <button
            type="button"
            className="comp-tree-toggle"
            aria-label={`${rootOpen ? "Collapse" : "Expand"} ${experienceTitle}`}
            aria-expanded={rootOpen}
            onClick={() => setRootOpen(!rootOpen)}
          >
            {rootOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <button type="button" className="comp-tree-item" onClick={() => onSelect(null)}>
            <Box size={20} className="comp-icon comp-tree-root-icon" aria-hidden="true" />
            <span className="comp-tree-title">{experienceTitle}</span>
          </button>
        </div>

        {rootOpen &&
          (topLevel.length > 0 ? (
            renderNodes(null)
          ) : (
            <p className="comp-empty-text">
              {isFiltering ? "No components match your filters." : "No components yet."}
            </p>
          ))}
      </div>
    </section>
  );
}

export default ComponentTree;
