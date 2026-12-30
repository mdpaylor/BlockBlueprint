package com.bloxblueprint.bloxblueprint.repositories;

import com.bloxblueprint.bloxblueprint.entities.Tag;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface TagRepository extends JpaRepository<Tag, Long> {

    // Only the tags that belong to this experience; used to reject tag ids
    // from another experience.
    List<Tag> findAllByIdInAndExperience_Id(Collection<Long> ids, long experienceId);
}
