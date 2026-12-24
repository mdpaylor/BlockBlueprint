package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.Component;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Body for creating or updating a component.
 * <ul>
 *   <li>{@code status}: null means ACTIVE on create and "leave unchanged" on update.</li>
 *   <li>{@code parentId}: null means a top-level component.</li>
 *   <li>{@code tagIds}: null means no tags on create and "leave unchanged" on update;
 *       an empty list clears them.</li>
 * </ul>
 */
public record ComponentRequestDto(
        @NotBlank(message = "Title is required")
        @Size(max = 255, message = "Title must be at most 255 characters")
        String title,

        @Size(max = 10000, message = "Description must be at most 10000 characters")
        String description,

        // Any Roblox class name, e.g. Script, ModuleScript, RemoteEvent, Folder.
        @NotBlank(message = "Type is required")
        @Size(max = 64, message = "Type must be at most 64 characters")
        @Pattern(regexp = "^[A-Z][A-Za-z0-9]*$",
                message = "Type must be a Roblox class name, e.g. Script or ModuleScript")
        String type,

        Component.ComponentStatus status,

        Long parentId,

        List<Long> tagIds
) {
}
