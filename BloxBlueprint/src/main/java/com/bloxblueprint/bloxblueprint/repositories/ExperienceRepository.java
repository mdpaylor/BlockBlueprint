package com.bloxblueprint.bloxblueprint.repositories;

import com.bloxblueprint.bloxblueprint.dtos.dashboard.ExperienceBriefDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceRow;
import com.bloxblueprint.bloxblueprint.entities.Experience;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ExperienceRepository extends JpaRepository<Experience, Long>
{
    // Experience columns plus child counts, as correlated subqueries so a whole
    // list of cards loads in one query.
    String EXPERIENCE_ROW_SELECT = """
        SELECT new com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceRow(
            e.id,
            e.title,
            e.description,
            e.imageUrl,
            e.status,
            e.createdAt,
            e.updatedAt,
            (SELECT COUNT(c) FROM Component c WHERE c.experience = e),
            (SELECT COUNT(t) FROM Task t WHERE t.experience = e),
            (SELECT COUNT(u) FROM Update u WHERE u.experience = e),
            (SELECT COUNT(g) FROM Tag g WHERE g.experience = e)
        )
        FROM Experience e
    """;

    @Query("""
        SELECT new com.bloxblueprint.bloxblueprint.dtos.dashboard.ExperienceBriefDto(
            e.id,
            e.title,
            NULL
        )
        FROM Experience e
        WHERE e.user.id = :userId
        ORDER BY e.id
    """)
    List<ExperienceBriefDto> findExperienceBriefsByUserId(
            @Param("userId") long userId
    );

    // The experience only if it belongs to this user; the basis of every
    // ownership check (see ExperienceAccessService).
    Optional<Experience> findByIdAndUser_Username(long id, String username);

    @Query(EXPERIENCE_ROW_SELECT + " WHERE e.user.username = :username")
    List<ExperienceRow> findExperienceRowsByUsername(
            @Param("username") String username
    );

    @Query(EXPERIENCE_ROW_SELECT + " WHERE e.id = :id")
    Optional<ExperienceRow> findExperienceRowById(@Param("id") long id);
}
