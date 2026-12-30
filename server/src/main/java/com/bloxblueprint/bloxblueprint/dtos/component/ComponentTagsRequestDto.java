package com.bloxblueprint.bloxblueprint.dtos.component;

import jakarta.validation.constraints.NotNull;

import java.util.List;

/** Body for PUT /{id}/tags: the component's full tag set (an empty list clears it). */
public record ComponentTagsRequestDto(
        @NotNull(message = "Tag ids are required")
        List<Long> tagIds
) {
}
