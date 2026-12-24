package com.bloxblueprint.bloxblueprint.dtos.component;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body for creating or updating a component function.
 * A null {@code parentFunctionId} makes it a top-level function.
 */
public record ComponentFunctionRequestDto(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must be at most 255 characters")
        String title,

        @Size(max = 10000, message = "Description must be at most 10000 characters")
        String description,

        Long parentFunctionId
) {
}
