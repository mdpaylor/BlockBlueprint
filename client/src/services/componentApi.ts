import { apiFetch } from "./apiClient";
import type {
    ComponentFunctionRequest,
    ComponentLinkRequest,
    ComponentRequest,
} from "../types/componentTypes";

const JSON_HEADERS = { "Content-Type": "application/json" };

function base(experienceId: number) {
    return `/api/experiences/${experienceId}/components`;
}

function send(path: string, method: string, body?: unknown) {
    return apiFetch(path, {
        method,
        headers: JSON_HEADERS,
        body: body === undefined ? undefined : JSON.stringify(body),
    });
}

// ---------- Components ----------

/** Every component of the experience (filters are applied client-side). */
export function getComponents(experienceId: number) {
    return send(base(experienceId), "GET");
}

export function getComponent(experienceId: number, componentId: number) {
    return send(`${base(experienceId)}/${componentId}`, "GET");
}

export function createComponent(experienceId: number, body: ComponentRequest) {
    return send(base(experienceId), "POST", body);
}

export function updateComponent(experienceId: number, componentId: number, body: ComponentRequest) {
    return send(`${base(experienceId)}/${componentId}`, "PUT", body);
}

/** Also deletes everything inside it (database cascade). */
export function deleteComponent(experienceId: number, componentId: number) {
    return send(`${base(experienceId)}/${componentId}`, "DELETE");
}

// ---------- Functions ----------

export function createComponentFunction(
    experienceId: number,
    componentId: number,
    body: ComponentFunctionRequest,
) {
    return send(`${base(experienceId)}/${componentId}/functions`, "POST", body);
}

export function updateComponentFunction(
    experienceId: number,
    componentId: number,
    functionId: number,
    body: ComponentFunctionRequest,
) {
    return send(`${base(experienceId)}/${componentId}/functions/${functionId}`, "PUT", body);
}

export function deleteComponentFunction(experienceId: number, componentId: number, functionId: number) {
    return send(`${base(experienceId)}/${componentId}/functions/${functionId}`, "DELETE");
}

// ---------- Links ----------

export function createComponentLink(experienceId: number, componentId: number, body: ComponentLinkRequest) {
    return send(`${base(experienceId)}/${componentId}/links`, "POST", body);
}

/** Works from either end of the link. */
export function deleteComponentLink(experienceId: number, componentId: number, linkId: number) {
    return send(`${base(experienceId)}/${componentId}/links/${linkId}`, "DELETE");
}

/** Deep copy next to the original (like Studio's Duplicate). 400 for Roblox services. */
export function duplicateComponent(experienceId: number, componentId: number) {
    return send(`${base(experienceId)}/${componentId}/duplicate`, "POST");
}
