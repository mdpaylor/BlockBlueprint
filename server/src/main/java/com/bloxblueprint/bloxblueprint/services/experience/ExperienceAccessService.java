package com.bloxblueprint.bloxblueprint.services.experience;

import com.bloxblueprint.bloxblueprint.entities.Experience;
import com.bloxblueprint.bloxblueprint.repositories.ExperienceRepository;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Ownership check for anything nested under /api/experiences/{experienceId}.
 * Every controller that takes an experience id must go through this before
 * reading or changing data.
 */
@Service
@AllArgsConstructor
public class ExperienceAccessService {
    private final ExperienceRepository experienceRepository;

    /**
     * Returns the experience if it exists and belongs to {@code username}.
     * Otherwise throws 404 — deliberately not 403, so other users can't tell
     * which experience ids exist.
     */
    public Experience requireOwned(long experienceId, String username) {
        return experienceRepository
                .findByIdAndUser_Username(experienceId, username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Experience not found"));
    }
}
