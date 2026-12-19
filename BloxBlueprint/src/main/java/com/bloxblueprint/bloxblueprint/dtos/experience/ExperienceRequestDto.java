package com.bloxblueprint.bloxblueprint.dtos.experience;

import com.bloxblueprint.bloxblueprint.entities.Experience;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body for creating or updating an experience.
 * A null status means PLANNED on create and "leave unchanged" on update.
 */
public record ExperienceRequestDto(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must be at most 255 characters")
        String title,

        @Size(max = 10000, message = "Description must be at most 10000 characters")
        String description,

        @Size(max = 512, message = "Image URL must be at most 512 characters")
        String imageUrl,

        Experience.ExperienceStatus status
) {
}
