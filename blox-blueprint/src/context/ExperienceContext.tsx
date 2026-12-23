import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { matchPath } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { getInitialDashboardInfo } from "../services/experienceApi";
import type { ExperienceBrief, InitialDashboardDto } from "../types/experienceTypes";

export type ExperiencesStatus = "idle" | "loading" | "loaded" | "error";

type ExperienceContextValue = {
  activeExperience: ExperienceBrief | null;
  experiences: ExperienceBrief[] | null;
  experiencesStatus: ExperiencesStatus;
  setActiveExperience: Dispatch<SetStateAction<ExperienceBrief | null>>;
  setExperiences: Dispatch<SetStateAction<ExperienceBrief[] | null>>;
  // Fetch the project list again (e.g. after it failed to load).
  reloadExperiences: () => void;
  // Fill the project list from data loaded elsewhere, only if it's still empty.
  adoptExperiences: (briefs: ExperienceBrief[]) => void;
};

const ExperienceContext = createContext<ExperienceContextValue | undefined>(
  undefined,
);

// The experience to start on: the one in the URL (so a refresh of
// /experiences/:experienceId/... keeps it), else the current one if it still
// exists, else the first.
function pickActiveExperience(
  briefs: ExperienceBrief[],
  current: ExperienceBrief | null,
): ExperienceBrief | null {
  const match = matchPath("/experiences/:experienceId/*", window.location.pathname);
  const urlId = Number(match?.params.experienceId);

  return (
    briefs.find((brief) => brief.id === urlId) ??
    briefs.find((brief) => brief.id === current?.id) ??
    briefs[0] ??
    null
  );
}

// Returns the user's experience briefs, [] if they have none, or null on failure.
async function fetchExperienceBriefs(): Promise<ExperienceBrief[] | null> {
  try {
    const response = await getInitialDashboardInfo();

    // The dashboard endpoint answers 404 when the user has no experiences yet.
    if (response.status === 404) return [];

    if (!response.ok) {
      console.error("Experience list fetch failed", response.status, response.statusText);
      return null;
    }

    const data = (await response.json()) as InitialDashboardDto;
    return data?.experiences ?? [];
  } catch (e) {
    console.error("Error fetching experiences", e);
    return null;
  }
}

type ExperienceProviderProps = {
  children: ReactNode;
};

export function ExperienceProvider({ children }: ExperienceProviderProps) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [activeExperience, setActiveExperience] = useState<ExperienceBrief | null>(
    null,
  );
  const [experiences, setExperiences] = useState<ExperienceBrief[] | null>(null);

  // Each load is identified by user + attempt; `settled` records how the most
  // recent one ended, so the status can be derived without setting state
  // synchronously inside the effect.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [settled, setSettled] = useState<{ key: string; ok: boolean } | null>(null);
  const loadKey = `${userId}:${loadAttempt}`;

  useEffect(() => {
    if (userId === null) return;

    // Ignore a response that arrives after the user changed or a retry started.
    let ignore = false;
    const key = `${userId}:${loadAttempt}`;

    fetchExperienceBriefs().then((briefs) => {
      if (ignore) return;

      setSettled({ key, ok: briefs !== null });
      if (briefs) {
        setExperiences(briefs);
        setActiveExperience((current) => pickActiveExperience(briefs, current));
      }
    });

    return () => {
      ignore = true;
    };
  }, [userId, loadAttempt]);

  let experiencesStatus: ExperiencesStatus;
  if (userId === null) experiencesStatus = "idle";
  else if (experiences !== null) experiencesStatus = "loaded";
  else if (settled?.key !== loadKey) experiencesStatus = "loading";
  else experiencesStatus = "error";

  const reloadExperiences = useCallback(() => {
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  const adoptExperiences = useCallback((briefs: ExperienceBrief[]) => {
    setExperiences((current) => current ?? briefs);
    setActiveExperience((current) => current ?? pickActiveExperience(briefs, null));
  }, []);

  return (
    <ExperienceContext.Provider
      value={{
        activeExperience,
        experiences,
        experiencesStatus,
        setExperiences,
        setActiveExperience,
        reloadExperiences,
        adoptExperiences,
      }}
    >
      {children}
    </ExperienceContext.Provider>
  );
}

export function useExperience() {
  const context = useContext(ExperienceContext);

  if (context === undefined) {
    throw new Error("useExperience must be used inside ExperienceProvider");
  }

  return context;
}
