package com.bloxblueprint.bloxblueprint.controllers.experiences;

import com.bloxblueprint.bloxblueprint.dtos.dashboard.ExperienceDataDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceRequestDto;
import com.bloxblueprint.bloxblueprint.entities.Experience;
import com.bloxblueprint.bloxblueprint.services.experience.ExperienceAccessService;
import com.bloxblueprint.bloxblueprint.services.experience.ExperienceService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.List;

@AllArgsConstructor
@RestController
@RequestMapping("/api/experiences")
public class ExperienceController {
    private ExperienceService experienceService;
    private ExperienceAccessService experienceAccessService;

    @GetMapping
    public ResponseEntity<List<ExperienceDto>> getExperiences(
            Authentication authentication,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Experience.ExperienceStatus status,
            @RequestParam(required = false, defaultValue = "updated") String sort
    ) {
        return ResponseEntity.ok(
                experienceService.getExperiences(authentication.getName(), search, status, sort));
    }

    @PostMapping
    public ResponseEntity<ExperienceDto> createExperience(
            Authentication authentication,
            @Valid @RequestBody ExperienceRequestDto request,
            UriComponentsBuilder uriBuilder
    ) {
        ExperienceDto created = experienceService.createExperience(authentication.getName(), request);

        var location = uriBuilder
                .path("/api/experiences/{id}")
                .buildAndExpand(created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/{experienceId}")
    public ResponseEntity<ExperienceDto> getExperience(
            Authentication authentication,
            @PathVariable long experienceId
    ) {
        Experience experience =
                experienceAccessService.requireOwned(experienceId, authentication.getName());

        return ResponseEntity.ok(experienceService.getExperience(experience));
    }

    @PutMapping("/{experienceId}")
    public ResponseEntity<ExperienceDto> updateExperience(
            Authentication authentication,
            @PathVariable long experienceId,
            @Valid @RequestBody ExperienceRequestDto request
    ) {
        Experience experience =
                experienceAccessService.requireOwned(experienceId, authentication.getName());

        return ResponseEntity.ok(experienceService.updateExperience(experience, request));
    }

    @DeleteMapping("/{experienceId}")
    public ResponseEntity<Void> deleteExperience(
            Authentication authentication,
            @PathVariable long experienceId
    ) {
        Experience experience =
                experienceAccessService.requireOwned(experienceId, authentication.getName());

        experienceService.deleteExperience(experience);

        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{experienceId}/dashboard")
    public ResponseEntity<ExperienceDataDto> getExperienceDashboardData(
            Authentication authentication,
            @PathVariable long experienceId
    ) {
        Experience experience =
                experienceAccessService.requireOwned(experienceId, authentication.getName());

        return ResponseEntity.ok(experienceService.getExperienceDashboardData(experience));
    }
}
