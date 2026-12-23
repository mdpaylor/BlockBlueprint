import { apiFetch } from "./apiClient";
import type {
    ExperienceRequest,
    ExperienceSort,
    ExperienceStatus,
} from "../types/experienceTypes";

const JSON_HEADERS = { "Content-Type": "application/json" };

export type ExperienceListParams = {
    search?: string;
    status?: ExperienceStatus | "";
    sort?: ExperienceSort;
};

export function getExperiences({ search, status, sort }: ExperienceListParams = {}) {
    const params = new URLSearchParams();
    if (search?.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    if (sort) params.set("sort", sort);

    const query = params.toString();
    return apiFetch(`/api/experiences${query ? `?${query}` : ""}`, {
        method: "GET",
        headers: JSON_HEADERS,
    });
}

export function createExperience(body: ExperienceRequest) {
    return apiFetch("/api/experiences", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(body),
    });
}

export function updateExperience(experienceId: number, body: ExperienceRequest) {
    return apiFetch(`/api/experiences/${experienceId}`, {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify(body),
    });
}

export function deleteExperience(experienceId: number) {
    return apiFetch(`/api/experiences/${experienceId}`, {
        method: "DELETE",
    });
}

export function getInitialDashboardInfo(): Promise<Response> {
    const response = apiFetch("/api/dashboard", {
        method: "GET",
        headers: {
            'Content-Type': 'application/json'
        }
    });

    return response;
}

export function getSingleExperienceDashboard(experienceId: number) {
    const response = apiFetch(`/api/experiences/${experienceId}/dashboard`, {
        method: "GET",
        headers: {
            'Content-Type': 'application/json'
        }
    })

    return response;
}