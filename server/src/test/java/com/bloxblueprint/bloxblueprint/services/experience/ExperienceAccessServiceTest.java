package com.bloxblueprint.bloxblueprint.services.experience;

import com.bloxblueprint.bloxblueprint.entities.Experience;
import com.bloxblueprint.bloxblueprint.repositories.ExperienceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ExperienceAccessServiceTest {
    private ExperienceRepository experienceRepository;
    private ExperienceAccessService experienceAccessService;

    @BeforeEach
    void setUp() {
        experienceRepository = mock(ExperienceRepository.class);
        experienceAccessService = new ExperienceAccessService(experienceRepository);
    }

    @Test
    void returnsTheExperienceToItsOwner() {
        Experience experience = new Experience();
        experience.setId(1L);
        when(experienceRepository.findByIdAndUser_Username(1L, "owner"))
                .thenReturn(Optional.of(experience));

        assertThat(experienceAccessService.requireOwned(1L, "owner")).isSameAs(experience);
    }

    @Test
    void returns404WhenTheExperienceBelongsToSomeoneElse() {
        // The repository only matches on id AND username, so another user's
        // experience looks exactly like a missing one.
        when(experienceRepository.findByIdAndUser_Username(1L, "intruder"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> experienceAccessService.requireOwned(1L, "intruder"))
                .isInstanceOfSatisfying(ResponseStatusException.class, e ->
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void returns404WhenTheExperienceDoesNotExist() {
        when(experienceRepository.findByIdAndUser_Username(999L, "owner"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> experienceAccessService.requireOwned(999L, "owner"))
                .isInstanceOfSatisfying(ResponseStatusException.class, e ->
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
