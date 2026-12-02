export type ExperienceBrief = {
    id: number;
    title: string;
    updateVersion: string | null;
}

export type InitialDashboardDto = {
    experiences: ExperienceBrief[];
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