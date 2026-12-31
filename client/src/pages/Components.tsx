import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowUpDown, Box, ChevronDown, LayoutGrid, List, Search, X } from "lucide-react";
import PageHeader from "../components/shared/PageHeader";
import ComponentTree from "../components/componentsPage/ComponentTree";
import ComponentContentsPanel from "../components/componentsPage/ComponentContentsPanel";
import ComponentDetailPanel from "../components/componentsPage/ComponentDetailPanel";
import ComponentFormModal from "../components/componentsPage/ComponentFormModal";
import DeleteComponentDialog from "../components/componentsPage/DeleteComponentDialog";
import { useExperience } from "../context/ExperienceContext";
import { duplicateComponent, getComponent, getComponents } from "../services/componentApi";
import type {
  ComponentDetail,
  ComponentSort,
  ComponentSummary,
} from "../types/componentTypes";
import {
  ancestors,
  canDuplicate,
  componentComparator,
  descendantIds,
  idsWithAncestors,
  indexComponents,
  isContainer,
  TYPE_GROUPS,
  type TypeGroup,
} from "../utils/componentTree";
import "../css/main/Components.css";

const VIEW_STORAGE_KEY = "components.view";

const SORT_OPTIONS: { value: ComponentSort; label: string }[] = [
  { value: "updated", label: "Last Updated" },
  { value: "title", label: "Name (A–Z)" },
  { value: "created", label: "Newest First" },
];

type View = "grid" | "list";

function readStoredView(): View {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "grid" ? "grid" : "list";
  } catch {
    return "list";
  }
}

function storeView(view: View) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Storage can be unavailable (private mode, blocked); the toggle still works.
  }
}

type ModalState =
  | { kind: "create"; parentId: number | null }
  | { kind: "edit"; component: ComponentDetail | ComponentSummary }
  | { kind: "delete"; component: { id: number; title: string } };

/** `data` is null when the request failed; `status` is 0 when the server couldn't be reached. */
async function fetchJson<T>(request: Promise<Response>): Promise<{ status: number; data: T | null }> {
  try {
    const response = await request;
    if (!response.ok) return { status: response.status, data: null };
    return { status: response.status, data: (await response.json()) as T };
  } catch (e) {
    console.error("Request failed", e);
    return { status: 0, data: null };
  }
}

function Components() {
  const { activeExperience, experiencesStatus } = useExperience();

  return (
    <div className="page comp page-bg">
      <div className="page-bg-grid" aria-hidden="true" />
      {activeExperience ? (
        // Keyed so switching experiences starts from a clean slate.
        <ComponentsView
          key={activeExperience.id}
          experienceId={activeExperience.id}
          experienceTitle={activeExperience.title}
        />
      ) : (
        <div className="exp-state">
          {experiencesStatus === "loading" ? "Loading your projects…" : "Select a project to see its components."}
        </div>
      )}
    </div>
  );
}

type ComponentsViewProps = {
  experienceId: number;
  experienceTitle: string;
};

function ComponentsView({ experienceId, experienceTitle }: ComponentsViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Selection and the type filter live in the URL: refresh keeps them, and the
  // dashboard's Project Structure links here with ?type=.
  const selectedParam = Number(searchParams.get("selected"));
  const selectedId = Number.isInteger(selectedParam) && selectedParam > 0 ? selectedParam : null;
  const typeFilter = searchParams.get("type") ?? "";

  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<TypeGroup>("all");
  const [sort, setSort] = useState<ComponentSort>("updated");
  const [view, setView] = useState<View>(readStoredView);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [modal, setModal] = useState<ModalState | null>(null);
  const [notice, setNotice] = useState<{ text: string; busy: boolean; error: boolean } | null>(null);

  // ---------- List ----------
  const [listReload, setListReload] = useState(0);
  const [listResult, setListResult] = useState<{ key: number; list: ComponentSummary[] | null } | null>(
    null,
  );

  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let ignore = false;
    const key = listReload;

    fetchJson<ComponentSummary[]>(getComponents(experienceId)).then(({ data }) => {
      if (ignore) return;

      if (data && !hasLoadedRef.current) {
        // First successful load: open the top levels and the path to the
        // selection (read from the URL as it is right now).
        hasLoadedRef.current = true;
        const selectedNow = Number(new URLSearchParams(window.location.search).get("selected"));
        setExpandedIds(initialExpanded(data, selectedNow > 0 ? selectedNow : null));
      }

      // A failed reload keeps the list we already have.
      setListResult((previous) => ({ key, list: data ?? previous?.list ?? null }));
    });

    return () => {
      ignore = true;
    };
  }, [experienceId, listReload]);

  const list = listResult?.list ?? null;
  const isListLoading = listResult?.key !== listReload && !list;
  const listFailed = !isListLoading && listResult !== null && listResult.list === null;
  const index = useMemo(() => indexComponents(list ?? []), [list]);

  // ---------- Detail ----------
  const [detailReload, setDetailReload] = useState(0);
  const [detailResult, setDetailResult] = useState<{
    id: number;
    detail: ComponentDetail | null;
    missing: boolean; // 404: deleted elsewhere, or a stale ?selected= link
  } | null>(null);

  useEffect(() => {
    if (selectedId === null) return;
    let ignore = false;
    const id = selectedId;

    fetchJson<ComponentDetail>(getComponent(experienceId, id)).then(({ status, data }) => {
      if (ignore) return;
      setDetailResult((previous) =>
        // On a failed reload keep showing what we had.
        data || status === 404 || previous?.id !== id
          ? { id, detail: data, missing: status === 404 }
          : previous,
      );
    });

    return () => {
      ignore = true;
    };
  }, [experienceId, selectedId, detailReload]);

  // Keep showing the previous detail for the same component while it reloads.
  const currentDetail = selectedId !== null && detailResult?.id === selectedId ? detailResult : null;
  const detail = currentDetail?.detail ?? null;
  const isDetailMissing = currentDetail?.missing ?? false;
  const isDetailLoading = selectedId !== null && !currentDetail;

  function reloadAll() {
    setListReload((n) => n + 1);
    setDetailReload((n) => n + 1);
  }

  // ---------- Selection ----------
  function select(id: number | null) {
    setSearchParams(
      (params) => {
        if (id === null) params.delete("selected");
        else params.set("selected", String(id));
        return params;
      },
      { replace: true },
    );

    if (id !== null) {
      // Reveal it in the tree, and open it if it's a folder.
      setExpandedIds((current) => {
        const next = new Set(current);
        for (const ancestor of ancestors(index, id)) next.add(ancestor.id);
        const component = index.byId.get(id);
        if (component && isContainer(component)) next.add(id);
        return next;
      });
    }
  }

  function setTypeFilter(type: string) {
    setSearchParams(
      (params) => {
        if (type) params.set("type", type);
        else params.delete("type");
        return params;
      },
      { replace: true },
    );
  }

  function toggleExpanded(id: number) {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // ---------- Filtering ----------
  const query = search.trim().toLowerCase();
  const groupTypes = TYPE_GROUPS.find((g) => g.value === group)?.types ?? null;
  const isFiltering = query !== "" || groupTypes !== null || typeFilter !== "";

  const matches = useMemo(() => {
    if (!list || !isFiltering) return null;
    return list.filter(
      (c) =>
        (!groupTypes || groupTypes.includes(c.type)) &&
        (!typeFilter || c.type === typeFilter) &&
        (!query || c.title.toLowerCase().includes(query) || c.type.toLowerCase().includes(query)),
    );
  }, [list, isFiltering, groupTypes, typeFilter, query]);

  const matchIds = useMemo(() => (matches ? new Set(matches.map((c) => c.id)) : null), [matches]);
  const visibleIds = useMemo(
    () => (matchIds ? idsWithAncestors(index, matchIds) : null),
    [index, matchIds],
  );

  const typeOptions = useMemo(() => {
    const types = new Set((list ?? []).map((c) => c.type));
    if (typeFilter) types.add(typeFilter);
    return [...types].sort();
  }, [list, typeFilter]);

  // ---------- Middle panel ----------
  const selected = selectedId !== null ? (index.byId.get(selectedId) ?? null) : null;
  // The folder being shown: the selection if it holds things, otherwise its parent.
  const folder = selected
    ? isContainer(selected)
      ? selected
      : selected.parentId !== null
        ? (index.byId.get(selected.parentId) ?? null)
        : null
    : null;

  const compare = componentComparator(sort);
  const contents = matches
    ? [...matches].sort(compare)
    : [...(index.childrenOf.get(folder?.id ?? null) ?? [])].sort(compare);

  // ---------- Modals ----------
  function handleSaved(saved: ComponentDetail, isNew: boolean) {
    setModal(null);
    reloadAll();
    if (isNew) {
      setExpandedIds((current) => new Set([...current, ...saved.breadcrumb.map((crumb) => crumb.id)]));
      select(saved.id);
    }
  }

  function handleDeleted(deletedId: number) {
    setModal(null);
    // If the selection was deleted (or was inside what got deleted), move up to its parent.
    if (selectedId !== null && descendantIds(index, deletedId).has(selectedId)) {
      select(index.byId.get(deletedId)?.parentId ?? null);
    }
    // The open detail may list links to what was deleted.
    reloadAll();
  }

  async function handleDuplicate(id: number) {
    const original = index.byId.get(id);
    if (!original || notice?.busy) return;

    setNotice({ text: `Duplicating “${original.title}”…`, busy: true, error: false });
    const { data: copy } = await fetchJson<ComponentDetail>(duplicateComponent(experienceId, id));
    reloadAll();

    if (!copy) {
      setNotice({ text: `Couldn't duplicate “${original.title}”.`, busy: false, error: true });
      return;
    }
    setNotice(null);
    // The copy sits next to the original: open the same path, then select it.
    setExpandedIds((current) => {
      const next = new Set(current);
      for (const ancestor of ancestors(index, id)) next.add(ancestor.id);
      return next;
    });
    select(copy.id);
  }

  const total = list?.length ?? 0;
  const countLabel = matches
    ? `${matches.length} of ${total} ${total === 1 ? "Component" : "Components"}`
    : `${total} ${total === 1 ? "Component" : "Components"}`;

  return (
    <>
      <PageHeader
        icon={Box}
        title={"Components"}
        description={"Map the structure of your Roblox project and manage every asset and system."}
        onClickFunction={() => setModal({ kind: "create", parentId: folder?.id ?? null })}
        buttonText={"New Component"}
      />

      <div className="exp-toolbar comp-toolbar">
        <span className="exp-count comp-count" aria-live="polite">
          {list ? countLabel : "Components"}
        </span>

        <label className="exp-search comp-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search components..."
            aria-label="Search components"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <div className="comp-chips" role="group" aria-label="Category">
          {TYPE_GROUPS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className="comp-chip"
              aria-pressed={group === value}
              onClick={() => setGroup(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="exp-select">
          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="">All Types</option>
            {typeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <ChevronDown className="exp-select-chevron" size={16} aria-hidden="true" />
        </div>

        <div className="exp-select exp-select--sort">
          <ArrowUpDown className="exp-select-icon" size={16} aria-hidden="true" />
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(event) => setSort(event.target.value as ComponentSort)}
          >
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown className="exp-select-chevron" size={16} aria-hidden="true" />
        </div>

        <div className="exp-view-toggle" role="group" aria-label="Layout">
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => {
              setView("grid");
              storeView("grid");
            }}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={view === "list"}
            onClick={() => {
              setView("list");
              storeView("list");
            }}
          >
            <List size={18} />
          </button>
        </div>
      </div>

      {notice && (
        <div className={`comp-notice${notice.error ? " comp-notice--error" : ""}`} role={notice.error ? "alert" : "status"}>
          <span>{notice.text}</span>
          {!notice.busy && (
            <button type="button" className="comp-notice-close" aria-label="Dismiss" onClick={() => setNotice(null)}>
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {isListLoading ? (
        <div className="exp-state">Loading components…</div>
      ) : listFailed || !list ? (
        <div className="exp-state" role="alert">
          <span className="exp-state-title">Couldn't load components</span>
          <button
            type="button"
            className="exp-btn exp-btn-secondary"
            onClick={() => setListReload((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="comp-panels">
          <ComponentTree
            experienceTitle={experienceTitle}
            index={index}
            visibleIds={visibleIds}
            matchIds={matchIds}
            selectedId={selectedId}
            expandedIds={expandedIds}
            onToggle={toggleExpanded}
            onSelect={select}
          />

          <ComponentContentsPanel
            experienceTitle={experienceTitle}
            index={index}
            mode={matches ? "results" : "folder"}
            folder={folder}
            items={contents}
            view={view}
            selectedId={selectedId}
            onSelect={select}
            onCreate={(parentId) => setModal({ kind: "create", parentId })}
            onEdit={(component) => setModal({ kind: "edit", component })}
            onDuplicate={(component) => handleDuplicate(component.id)}
            onDelete={(component) => setModal({ kind: "delete", component })}
          />

          {detail ? (
            <ComponentDetailPanel
              key={detail.id}
              experienceId={experienceId}
              experienceTitle={experienceTitle}
              detail={detail}
              allComponents={list}
              onSelect={select}
              onEdit={() => setModal({ kind: "edit", component: detail })}
              onDuplicate={canDuplicate(detail) ? () => handleDuplicate(detail.id) : undefined}
              onDelete={detail.deletable ? () => setModal({ kind: "delete", component: detail }) : undefined}
              onChanged={reloadAll}
            />
          ) : (
            <section className="comp-panel comp-detail comp-detail--empty" aria-label="Component details">
              <div className="comp-panel-empty">
                {isDetailLoading ? (
                  <span>Loading…</span>
                ) : isDetailMissing ? (
                  <>
                    <span className="exp-state-title">This component no longer exists</span>
                    <button type="button" className="exp-btn exp-btn-secondary" onClick={() => select(null)}>
                      Back to Project Structure
                    </button>
                  </>
                ) : selectedId !== null ? (
                  <>
                    <span className="exp-state-title">Couldn't load this component</span>
                    <button
                      type="button"
                      className="exp-btn exp-btn-secondary"
                      onClick={() => setDetailReload((n) => n + 1)}
                    >
                      Retry
                    </button>
                  </>
                ) : (
                  <>
                    <span className="exp-state-icon" aria-hidden="true">
                      <Box size={28} strokeWidth={1.5} />
                    </span>
                    <span className="exp-state-title">No component selected</span>
                    <span>Select a component to see its details.</span>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {modal?.kind === "create" && (
        <ComponentFormModal
          experienceId={experienceId}
          index={index}
          component={null}
          defaultParentId={modal.parentId}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {modal?.kind === "edit" && (
        <ComponentFormModal
          key={modal.component.id}
          experienceId={experienceId}
          index={index}
          component={modal.component}
          defaultParentId={null}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {modal?.kind === "delete" && (
        <DeleteComponentDialog
          experienceId={experienceId}
          component={modal.component}
          descendantCount={descendantIds(index, modal.component.id).size - 1}
          onClose={() => setModal(null)}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}

/** Top-level components with children, plus the path to `selectedId`. */
function initialExpanded(list: ComponentSummary[], selectedId: number | null): Set<number> {
  const index = indexComponents(list);
  const expanded = new Set<number>();
  for (const top of index.childrenOf.get(null) ?? []) {
    if ((index.childrenOf.get(top.id) ?? []).length > 0) expanded.add(top.id);
  }
  if (selectedId !== null) {
    for (const ancestor of ancestors(index, selectedId)) expanded.add(ancestor.id);
    expanded.add(selectedId);
  }
  return expanded;
}

export default Components;
