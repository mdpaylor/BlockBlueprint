package com.bloxblueprint.bloxblueprint.services.experience;

import com.bloxblueprint.bloxblueprint.dtos.dashboard.ExperienceBriefDto;
import com.bloxblueprint.bloxblueprint.dtos.dashboard.ExperienceDataDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceRequestDto;
import com.bloxblueprint.bloxblueprint.dtos.experience.ExperienceRow;
import com.bloxblueprint.bloxblueprint.entities.*;
import com.bloxblueprint.bloxblueprint.repositories.ExperienceRepository;
import com.bloxblueprint.bloxblueprint.repositories.UpdateRepository;
import com.bloxblueprint.bloxblueprint.repositories.UserRepository;
import com.bloxblueprint.bloxblueprint.services.component.ComponentService;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@AllArgsConstructor
public class ExperienceService {
    // The dashboard's task filters work client-side, so send the top N tasks
    // of every status rather than the top N overall.
    private static final int TASK_BRIEFS_PER_STATUS = 7;

    private ExperienceRepository experienceRepository;
    private UpdateRepository updateRepository;
    private UserRepository userRepository;
    private ComponentService componentService;

    // ---------- Experiences page (CRUD) ----------

    /**
     * Experience cards for the user, optionally filtered and sorted.
     *
     * @param search matches title or description, case-insensitive; null/blank = all
     * @param status only experiences with this status; null = all
     * @param sort   "updated" (default, newest first), "title" (A–Z) or "created" (newest first)
     */
    public List<ExperienceDto> getExperiences(
            String username,
            String search,
            Experience.ExperienceStatus status,
            String sort
    ) {
        List<ExperienceRow> rows = experienceRepository.findExperienceRowsByUsername(username);
        Map<Long, String> versions = latestReleasedVersions(
                rows.stream().map(ExperienceRow::id).toList());

        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        return rows.stream()
                .filter(row -> status == null || row.status() == status)
                .filter(row -> query.isEmpty() || matches(row, query))
                .map(row -> toDto(row, versions.get(row.id())))
                .sorted(comparatorFor(sort))
                .toList();
    }

    public ExperienceDto getExperience(Experience experience) {
        ExperienceRow row = experienceRepository
                .findExperienceRowById(experience.getId())
                .orElseThrow();

        return toDto(row, latestReleasedVersions(List.of(row.id())).get(row.id()));
    }

    /** Also creates the starter Roblox tree, in the same transaction: if seeding fails, so does the create. */
    @Transactional
    public ExperienceDto createExperience(String username, ExperienceRequestDto request) {
        User user = userRepository
                .findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Experience experience = new Experience();
        experience.setUser(user);
        experience.setTitle(request.title().trim());
        experience.setDescription(request.description());
        experience.setImageUrl(request.imageUrl());
        experience.setStatus(request.status() != null
                ? request.status()
                : Experience.ExperienceStatus.PLANNED);

        Experience savedExperience = experienceRepository.save(experience);
        componentService.createStarterComponents(savedExperience);

        return getExperience(savedExperience);
    }

    public ExperienceDto updateExperience(Experience experience, ExperienceRequestDto request) {
        experience.setTitle(request.title().trim());
        experience.setDescription(request.description());
        experience.setImageUrl(request.imageUrl());
        if (request.status() != null)
            experience.setStatus(request.status());

        return getExperience(experienceRepository.saveAndFlush(experience));
    }

    /** Deletes the experience; the database cascades to everything under it (V2 migration). */
    public void deleteExperience(Experience experience) {
        experienceRepository.delete(experience);
    }

    private static boolean matches(ExperienceRow row, String query) {
        return row.title().toLowerCase(Locale.ROOT).contains(query)
                || (row.description() != null
                    && row.description().toLowerCase(Locale.ROOT).contains(query));
    }

    private static Comparator<ExperienceDto> comparatorFor(String sort) {
        if ("title".equalsIgnoreCase(sort))
            return Comparator.comparing(ExperienceDto::title, String.CASE_INSENSITIVE_ORDER);

        if ("created".equalsIgnoreCase(sort))
            return Comparator.comparing(ExperienceDto::createdAt).reversed();

        return Comparator.comparing(ExperienceDto::lastUpdated).reversed();
    }

    private static ExperienceDto toDto(ExperienceRow row, String currentVersion) {
        return new ExperienceDto(
                row.id(),
                row.title(),
                row.description(),
                row.imageUrl(),
                row.status(),
                currentVersion,
                row.createdAt(),
                row.updatedAt() != null ? row.updatedAt() : row.createdAt(),
                row.componentCount(),
                row.taskCount(),
                row.updateCount(),
                row.tagCount()
        );
    }

    // ---------- Dashboard ----------

    /** Dashboard data for an experience the caller has already been checked to own. */
    public ExperienceDataDto getExperienceDashboardData(Experience experience) {
        return ExperienceDataDto.builder()
                .id(experience.getId())
                .title(experience.getTitle())
                .liveUpdate(getLiveUpdate(experience))
                .componentCount(experience.getComponents().size())
                .tasksInProgressCount(getTasksInProgressCount(experience))
                .plannedUpdatesCount(getPlannedUpdatesCount(experience))
                .usedTagCount(experience.getTags().size())
                .componentTypeCounts(getComponentTypeCounts(experience))
                .tasks(getTaskBriefs(experience))
                .nextUpdate(getNextUpdate(experience))
                .recentNotes(getRecentNoteBriefs(experience))
                .topTags(getTopTagBriefs(experience))
                .build();
    }

    public List<ExperienceBriefDto> getExperienceBriefsByUserId(long userId) {
        List<ExperienceBriefDto> briefs = experienceRepository.findExperienceBriefsByUserId(userId);

        if (briefs.isEmpty())
            return briefs;

        Map<Long, String> latestVersionByExperienceId = latestReleasedVersions(
                briefs.stream().map(ExperienceBriefDto::id).toList());

        return briefs.stream()
                .map(brief -> new ExperienceBriefDto(
                        brief.id(),
                        brief.title(),
                        latestVersionByExperienceId.get(brief.id())
                ))
                .toList();
    }

    /**
     * Version of the most recently released update for each experience.
     * Experiences with no released update are absent from the map.
     */
    private Map<Long, String> latestReleasedVersions(List<Long> experienceIds) {
        if (experienceIds.isEmpty())
            return Map.of();

        return updateRepository
                .findReleasedUpdateInfoByExperienceIds(experienceIds)
                .stream()
                .filter(row -> row[2] != null)
                .collect(Collectors.groupingBy(
                        row -> (Long) row[0],
                        Collectors.collectingAndThen(
                                Collectors.maxBy(Comparator.comparing(row -> (LocalDateTime) row[2])),
                                maxRow -> maxRow.map(row -> (String) row[1]).orElse(null)
                        )
                ));
    }

    private int getTasksInProgressCount(Experience experience) {
        return experience
                .getTasks().stream()
                .filter(task -> task.getStatus() != Task.TaskStatus.COMPLETED)
                .toList()
                .size();
    }

    private int getPlannedUpdatesCount(Experience experience) {
        return experience
                .getUpdates().stream()
                .filter(update -> update.getStatus() != Update.UpdateStatus.RELEASED)
                .toList()
                .size();
    }

    private ExperienceDataDto.LiveUpdate getLiveUpdate(Experience experience) {
        return experience
                .getUpdates().stream()
                .filter(u -> u.getStatus() == Update.UpdateStatus.RELEASED)
                .filter(u -> u.getReleaseDate() != null)
                .max(Comparator.comparing(Update::getReleaseDate))
                .map(u -> ExperienceDataDto.LiveUpdate.builder()
                        .id(u.getId())
                        .version(u.getVersion())
                        .build())
                .orElse(null);
    }

    private List<ExperienceDataDto.ComponentType> getComponentTypeCounts(Experience experience) {
        return experience
                .getComponents().stream()
                .collect(Collectors.groupingBy(Component::getType, Collectors.counting()))
                .entrySet().stream()
                .map(entry -> ExperienceDataDto.ComponentType.builder()
                        .type(entry.getKey())
                        .count(entry.getValue().intValue())
                        .build())
                .toList();
    }

    private List<ExperienceDataDto.TaskBrief> getTaskBriefs(Experience experience) {
        return experience
                .getTasks().stream()
                .collect(Collectors.groupingBy(Task::getStatus))
                .values().stream()
                .flatMap(tasksWithStatus -> tasksWithStatus.stream()
                        .sorted(Comparator.comparingInt(this::getPercentageComplete).reversed())
                        .limit(TASK_BRIEFS_PER_STATUS))
                .map(task -> ExperienceDataDto.TaskBrief.builder()
                        .id(task.getId())
                        .title(task.getTitle())
                        .priority(task.getPriority())
                        .status(task.getStatus())
                        .percentageComplete(getPercentageComplete(task))
                        .build())
                .toList();
    }

    private ExperienceDataDto.NextUpdate getNextUpdate(Experience experience) {
        return experience
                .getUpdates().stream()
                .filter(u -> u.getStatus() != Update.UpdateStatus.RELEASED)
                .min(Comparator.comparing(Update::getReleaseDate))
                .map(u -> ExperienceDataDto.NextUpdate.builder()
                        .id(u.getId())
                        .title(u.getTitle())
                        .version(u.getVersion())
                        .status(u.getStatus())
                        .releaseDate(u.getReleaseDate())
                        .taskCount(u.getTasks().size())
                        .build())
                .orElse(null);
    }

    private List<ExperienceDataDto.NoteBrief> getRecentNoteBriefs(Experience experience) {
        return experience
                .getNotes().stream()
                .sorted(Comparator.comparing(Note::getUpdatedAt).reversed())
                .limit(4)
                .map(n -> ExperienceDataDto.NoteBrief.builder()
                        .id(n.getId())
                        .title(n.getTitle())
                        .updatedAt(n.getUpdatedAt())
                        .build())
                .toList();
    }

    private List<ExperienceDataDto.TagBrief> getTopTagBriefs(Experience experience) {
        return experience
                .getTags().stream()
                .sorted(Comparator.comparingInt(this::getTagUseCount)
                        .reversed()
                        .thenComparing(Tag::getTitle))
                .map(tag -> ExperienceDataDto.TagBrief.builder()
                        .id(tag.getId())
                        .title(tag.getTitle())
                        .color(tag.getColor())
                        .useCount(getTagUseCount(tag))
                        .build())
                .toList();
    }

    private int getPercentageComplete(Task task) {
        BigDecimal estimated = task.getEstimatedHours();
        BigDecimal completed = task.getCompletedHours();

        if (estimated == null || completed == null || estimated.signum() == 0)
            return 0;

        return completed
                .divide(estimated, 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP)
                .intValue();
    }

    private int getTagUseCount(Tag tag) {
        return tag.getTasks().size() + tag.getComponents().size();
    }
}
