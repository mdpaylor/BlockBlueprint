// Mirrors the backend DTOs in server/.../dtos/component/.

export type ComponentStatus = "ACTIVE" | "PLANNED" | "DEPRECATED";

export type RelationshipType = "USES" | "CALLS" | "REQUIRES" | "PARENTS" | "REFERENCES";

export type ComponentSort = "updated" | "title" | "created";

export type ComponentTag = {
    id: number;
    title: string;
    color: string;
};

/** Just enough of a component to name it (breadcrumbs, link targets). */
export type ComponentRef = {
    id: number;
    title: string;
    type: string;
};

/** One row of GET /components. The list is flat: build the tree from parentId. */
export type ComponentSummary = {
    id: number;
    title: string;
    type: string; // Roblox class name, e.g. "Script", "ModuleScript", "Folder"
    status: ComponentStatus;
    parentId: number | null;
    tags: ComponentTag[];
    childCount: number;
    lastUpdated: string;
    matches: boolean;
    /** False for core Roblox components (services, Camera, ...): no delete, type and parent locked. */
    deletable: boolean;
};

export type ComponentFunction = {
    id: number;
    title: string;
    description: string | null;
    parentFunctionId: number | null;
    createdAt: string;
    lastUpdated: string;
};

export type ComponentLink = {
    id: number;
    relationshipType: RelationshipType;
    /** OUTGOING: this component → other. INCOMING: other → this component. */
    direction: "OUTGOING" | "INCOMING";
    component: ComponentRef;
};

export type ComponentDetail = {
    id: number;
    title: string;
    description: string | null;
    type: string;
    status: ComponentStatus;
    parentId: number | null;
    /** Ancestors from the top level down to the direct parent; excludes the component. */
    breadcrumb: ComponentRef[];
    tags: ComponentTag[];
    functions: ComponentFunction[];
    links: ComponentLink[];
    createdAt: string;
    lastUpdated: string;
    deletable: boolean;
};

/** Leaving tagIds out keeps the component's current tags on update. */
export type ComponentRequest = {
    title: string;
    description: string | null;
    type: string;
    status: ComponentStatus;
    parentId: number | null;
    tagIds?: number[];
};

export type ComponentFunctionRequest = {
    title: string;
    description: string | null;
    parentFunctionId: number | null;
};

export type ComponentLinkRequest = {
    toComponentId: number;
    relationshipType: RelationshipType;
};
