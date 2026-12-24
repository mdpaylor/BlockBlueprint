package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.ComponentLink;
import jakarta.validation.constraints.NotNull;

/** Body for POST /{id}/links: a link from this component to {@code toComponentId}. */
public record ComponentLinkRequestDto(
        @NotNull(message = "Linked component is required")
        Long toComponentId,

        @NotNull(message = "Relationship type is required")
        ComponentLink.ComponentLinkRelationshipType relationshipType
) {
}
