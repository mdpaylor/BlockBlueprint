package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.ComponentFunction;

import java.time.LocalDateTime;

/** A function on a component. Functions can nest; build the tree from {@code parentFunctionId}. */
public record ComponentFunctionDto(
        long id,
        String title,
        String description,
        Long parentFunctionId,
        LocalDateTime createdAt,
        LocalDateTime lastUpdated
) {
    public static ComponentFunctionDto from(ComponentFunction function) {
        ComponentFunction parent = function.getParentFunction();
        return new ComponentFunctionDto(
                function.getId(),
                function.getTitle(),
                function.getDescription(),
                parent != null ? parent.getId() : null,
                function.getCreatedAt(),
                function.getUpdatedAt() != null ? function.getUpdatedAt() : function.getCreatedAt()
        );
    }
}
