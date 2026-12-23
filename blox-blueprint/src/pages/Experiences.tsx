import { useEffect, useState } from "react";
import {
  ArrowUpDown,
  ChevronDown,
  Gamepad2,
  LayoutGrid,
  List,
  Plus,
  Search,
} from "lucide-react";
import type {
  Experience,
  ExperienceBrief,
  ExperienceSort,
  ExperienceStatus,
} from "../types/experienceTypes";
import {
  getExperiences,
  type ExperienceListParams,
} from "../services/experienceApi";
import { useExperience } from "../context/ExperienceContext";
import {
  EXPERIENCE_STATUSES,
  EXPERIENCE_STATUS_DISPLAY,
} from "../utils/experienceStatus";
import ExperienceCard, {
  type ExperienceView,
} from "../components/experiences/ExperienceCard";
import ExperienceFormModal from "../components/experiences/ExperienceFormModal";
import DeleteExperienceDialog from "../components/experiences/DeleteExperienceDialog";
import "../css/main/Experiences.css";

const VIEW_STORAGE_KEY = "experiences.view";
const SEARCH_DEBOUNCE_MS = 250;

const SORT_OPTIONS: { value: ExperienceSort; label: string }[] = [
  { value: "updated", label: "Last Updated" },
  { value: "title", label: "Title" },
  { value: "created", label: "Date Created" },
];

function readStoredView(): ExperienceView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

function storeView(view: ExperienceView) {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    // Storage can be unavailable (private mode, blocked); the toggle still works.
  }
}

async function fetchExperienceList(
  params: ExperienceListParams,
): Promise<Experience[] | null> {
  try {
    const response = await getExperiences(params);
    if (!response.ok) {
      console.error(
        "Experiences fetch failed",
        response.status,
        response.statusText,
      );
      return null;
    }
    return (await response.json()) as Experience[];
  } catch (e) {
    console.error("Error fetching experiences", e);
    return null;
  }
}

function toBrief(experience: Experience): ExperienceBrief {
  return {
    id: experience.id,
    title: experience.title,
    updateVersion: experience.currentVersion,
  };
}

// Identifies one request, so a result can be matched to the filters it was fetched for.
function listKey(search: string, status: string, sort: string, reload: number) {
  return JSON.stringify([search.trim(), status, sort, reload]);
}

type ModalState =
  | { kind: "create" }
  | { kind: "edit"; experience: Experience }
  | { kind: "delete"; experience: Experience }
  | null;

function Experiences() {
  const {
    activeExperience,
    experiences: experienceBriefs,
    setActiveExperience,
    setExperiences,
    adoptExperiences,
  } = useExperience();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ExperienceStatus | "">("");
  const [sort, setSort] = useState<ExperienceSort>("updated");
  const [view, setView] = useState<ExperienceView>(readStoredView);
  const [reloadCount, setReloadCount] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);

  const [result, setResult] = useState<{
    key: string;
    experiences: Experience[] | null;
  } | null>(null);

  useEffect(() => {
    const timeout = setTimeout(
      () => setSearch(searchInput),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    // Ignore a response that arrives after the filters changed again.
    let ignore = false;
    const key = listKey(search, status, sort, reloadCount);

    fetchExperienceList({ search, status, sort }).then((experiences) => {
      if (ignore) return;
      setResult({ key, experiences });

      // An unfiltered list is the user's full project list: share it with the
      // dropdown/sidebar in case their own load failed (only fills an empty list).
      if (experiences && !search.trim() && !status) {
        adoptExperiences(experiences.map(toBrief));
      }
    });

    return () => {
      ignore = true;
    };
  }, [search, status, sort, reloadCount, adoptExperiences]);

  const isFetching = result?.key !== listKey(search, status, sort, reloadCount);
  const experiences = result?.experiences ?? null;
  const hasFilters = search.trim() !== "" || status !== "";

  function changeView(next: ExperienceView) {
    setView(next);
    storeView(next);
  }

  function reload() {
    setReloadCount((count) => count + 1);
  }

  function openExperience(experience: Experience) {
    setActiveExperience(toBrief(experience));
  }

  // Keep the project dropdown and sidebar (ExperienceContext) in step with changes here.
  function handleSaved(saved: Experience, isNew: boolean) {
    const brief = toBrief(saved);

    if (isNew) {
      setExperiences((current) => [brief, ...(current ?? [])]);
      setActiveExperience((current) => current ?? brief);
    } else {
      setExperiences(
        (current) =>
          current?.map((item) =>
            item.id === saved.id ? { ...item, title: saved.title } : item,
          ) ?? current,
      );
      setActiveExperience((current) =>
        current?.id === saved.id ? { ...current, title: saved.title } : current,
      );
    }

    setModal(null);
    reload();
  }

  function handleDeleted(experienceId: number) {
    const remaining = (experienceBriefs ?? []).filter(
      (item) => item.id !== experienceId,
    );
    setExperiences(remaining);
    if (activeExperience?.id === experienceId) {
      setActiveExperience(remaining[0] ?? null);
    }

    setModal(null);
    reload();
  }

  const count = experiences?.length ?? 0;

  function renderContent() {
    if (!experiences) {
      if (isFetching)
        return <div className="exp-state">Loading experiences…</div>;

      return (
        <div className="exp-state" role="alert">
          <span className="exp-state-title">Couldn't load experiences</span>
          <button
            type="button"
            className="exp-btn exp-btn-secondary"
            onClick={reload}
          >
            Retry
          </button>
        </div>
      );
    }

    if (experiences.length === 0 && !isFetching) {
      if (hasFilters) {
        return (
          <div className="exp-state">
            <span className="exp-state-title">
              No experiences match your filters
            </span>
            <span>Try a different search or status.</span>
          </div>
        );
      }

      return (
        <div className="exp-state">
          <span className="exp-state-icon" aria-hidden="true">
            <Gamepad2 size={32} strokeWidth={1.5} />
          </span>
          <span className="exp-state-title">No experiences yet</span>
          <span>Create an experience to start planning your Roblox game.</span>
          <button
            type="button"
            className="exp-new-button"
            onClick={() => setModal({ kind: "create" })}
          >
            <Plus size={18} />
            Create your first experience
          </button>
        </div>
      );
    }

    return (
      <div
        className={`${view === "grid" ? "exp-grid" : "exp-list"}${isFetching ? " refreshing" : ""}`}
        aria-busy={isFetching}
      >
        {experiences.map((experience) => (
          <ExperienceCard
            key={experience.id}
            experience={experience}
            view={view}
            isActive={experience.id === activeExperience?.id}
            onOpen={openExperience}
            onEdit={(item) => setModal({ kind: "edit", experience: item })}
            onDelete={(item) => setModal({ kind: "delete", experience: item })}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="exp page-bg">
      <div className="page-bg-grid" aria-hidden="true" />

      <header className="exp-header">
        <div className="page-bg-grid exp-header-grid" aria-hidden="true" />
        <span className="exp-header-icon" aria-hidden="true">
          <Gamepad2 size={28} />
        </span>
        <div className="exp-header-text">
          <h1>Experiences</h1>
          <p>Manage and organize all of your Roblox game projects.</p>
        </div>
        <button
          type="button"
          className="exp-new-button"
          onClick={() => setModal({ kind: "create" })}
        >
          <Plus size={18} />
          New Experience
        </button>
      </header>

      <div className="exp-toolbar">
        <span className="exp-count" aria-live="polite">
          {experiences
            ? `${count} ${count === 1 ? "Experience" : "Experiences"}`
            : "Experiences"}
        </span>

        <label className="exp-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search experiences..."
            aria-label="Search experiences"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </label>

        <div className="exp-select">
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as ExperienceStatus | "")
            }
          >
            <option value="">All Statuses</option>
            {EXPERIENCE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {EXPERIENCE_STATUS_DISPLAY[value].label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="exp-select-chevron"
            size={16}
            aria-hidden="true"
          />
        </div>

        <div className="exp-select exp-select--sort">
          <ArrowUpDown
            className="exp-select-icon"
            size={16}
            aria-hidden="true"
          />
          <select
            aria-label="Sort by"
            value={sort}
            onChange={(event) => setSort(event.target.value as ExperienceSort)}
          >
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="exp-select-chevron"
            size={16}
            aria-hidden="true"
          />
        </div>

        <div className="exp-view-toggle" role="group" aria-label="Layout">
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={view === "grid"}
            onClick={() => changeView("grid")}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={view === "list"}
            onClick={() => changeView("list")}
          >
            <List size={18} />
          </button>
        </div>
      </div>

      <div className="exp-scroll">{renderContent()}</div>

      {modal?.kind === "create" && (
        <ExperienceFormModal
          experience={null}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {modal?.kind === "edit" && (
        <ExperienceFormModal
          key={modal.experience.id}
          experience={modal.experience}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {modal?.kind === "delete" && (
        <DeleteExperienceDialog
          experience={modal.experience}
          onClose={() => setModal(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}

export default Experiences;
