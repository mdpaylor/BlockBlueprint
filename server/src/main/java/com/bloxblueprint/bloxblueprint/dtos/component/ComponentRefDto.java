package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.Component;

/** Just enough of a component to name it: used for breadcrumbs and link targets. */
public record ComponentRefDto(long id, String title, String type) {
    public static ComponentRefDto from(Component component) {
        return new ComponentRefDto(component.getId(), component.getTitle(), component.getType());
    }
}
