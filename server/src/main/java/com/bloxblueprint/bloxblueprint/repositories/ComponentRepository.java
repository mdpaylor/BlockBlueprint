package com.bloxblueprint.bloxblueprint.repositories;

import com.bloxblueprint.bloxblueprint.entities.Component;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ComponentRepository extends JpaRepository<Component, Long> {

    // The component only if it belongs to this experience; combined with
    // ExperienceAccessService this scopes every component route to its owner.
    Optional<Component> findByIdAndExperience_Id(long id, long experienceId);

    // Whether the experience already has any of these types (starter seeding check).
    boolean existsByExperience_IdAndTypeIn(long experienceId, Collection<String> types);

    // Every component of an experience with its tags, in one query, for the
    // list/tree. Parents are in the same result set, so no extra lookups.
    @Query("""
        SELECT DISTINCT c FROM Component c
        LEFT JOIN FETCH c.tags
        WHERE c.experience.id = :experienceId
    """)
    List<Component> findAllByExperienceIdWithTags(@Param("experienceId") long experienceId);

    // Bulk delete so the database's ON DELETE rules (V2) decide what happens to
    // child components, functions, links, notes and monetizations. A JPA remove
    // would follow Component.note's CascadeType.ALL and delete the note instead
    // of unlinking it.
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM Component c WHERE c.id = :id")
    void deleteByIdBulk(@Param("id") long id);
}
