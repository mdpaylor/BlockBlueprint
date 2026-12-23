export type ExperienceBrief = {
    id: number;
    title: string;
    updateVersion: string | null;
}

export type InitialDashboardDto = {
    experiences: ExperienceBrief[];
}

export type ExperienceStatus = "PLANNED" | "IN_PROGRESS" | "LIVE";

export type ExperienceSort = "updated" | "title" | "created";

// Matches the server's ExperienceDto (GET /api/experiences, /api/experiences/{id}).
export type Experience = {
    id: number;
    title: string;
    description: string | null;
    imageUrl: string | null;
    status: ExperienceStatus;
    // Version of the latest released update, or null if nothing is released.
    currentVersion: string | null;
    createdAt: string;
    lastUpdated: string;
    componentCount: number;
    taskCount: number;
    updateCount: number;
    tagCount: number;
}

// Body for POST /api/experiences and PUT /api/experiences/{id}.
export type ExperienceRequest = {
    title: string;
    description: string | null;
    imageUrl: string | null;
    status: ExperienceStatus;
}

// 400 response body from the server's GlobalExceptionHandler.
export type ValidationErrorResponse = {
    errors: Record<string, string>;
}

export type ExperienceDataDto = {
    id: number;
    title: string;
    liveUpdate: LiveUpdate;
    componentCount: number;
    tasksInProgressCount: number;
    plannedUpdatesCount: number;
    usedTagCount: number;
    componentTypeCounts: ComponentType[];
    tasks: TaskBrief[];
    nextUpdate: NextUpdate | null;
    recentNotes: NoteBrief[];
    topTags: TagBrief[];
}

export type LiveUpdate = {
    id: number;
    version: string;
}

export type ComponentType = {
    type: string;
    count: number;
}

export type TaskStatus =
    | "BACKLOG"
    | "TODO"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "BLOCKED";

export type TaskBrief = {
    id: number;
    title: string;
    priority: string;
    status: TaskStatus;
    percentageComplete: number;
}

export type NextUpdate = {
    id: number;
    title: string;
    version: string;
    status: string;
    releaseDate: string;
    taskCount: number;
}

export type NoteBrief = {
    id: number;
    title: string;
    updatedAt: string;
}

export type TagBrief = {
    id: number;
    title: string;
    color: string;
    useCount: number;
}