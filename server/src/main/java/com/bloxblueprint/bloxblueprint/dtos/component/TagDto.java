package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.Tag;

public record TagDto(long id, String title, String color) {
    public static TagDto from(Tag tag) {
        return new TagDto(tag.getId(), tag.getTitle(), tag.getColor());
    }
}
