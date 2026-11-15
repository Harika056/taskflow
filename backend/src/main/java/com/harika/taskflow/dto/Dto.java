package com.harika.taskflow.dto;

import com.harika.taskflow.domain.*;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Request and response shapes for the API, grouped in one place. */
public final class Dto {

    private Dto() {
    }

    // ---- auth ----
    public record RegisterRequest(@NotBlank String name,
                                  @NotBlank @Email String email,
                                  @NotBlank @Size(min = 8, max = 100) String password) {
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
    }

    public record RefreshRequest(@NotBlank String refreshToken) {
    }

    public record AuthResponse(String accessToken, String refreshToken, UserDto user) {
    }

    // ---- users ----
    public record UserDto(Long id, String name, String email, Role role) {
    }

    public record UpdateProfileRequest(@NotBlank String name) {
    }

    public record RoleRequest(@NotNull Role role) {
    }

    // ---- projects ----
    public record ProjectRequest(@NotBlank String name, String description) {
    }

    public record ProjectDto(Long id, String name, String description, UserDto owner, Instant createdAt) {
    }

    // ---- tasks ----
    public record TaskRequest(@NotBlank String title,
                              String description,
                              Priority priority,
                              Long projectId,
                              Long assigneeId,
                              LocalDate dueDate) {
    }

    public record StatusRequest(@NotNull TaskStatus status) {
    }

    public record AssigneeRequest(Long assigneeId) {
    }

    public record TaskDto(Long id, String title, String description, TaskStatus status, Priority priority,
                          Long projectId, UserDto assignee, UserDto createdBy, LocalDate dueDate,
                          Instant createdAt, Instant updatedAt) {
    }

    // ---- shared ----
    public record PageDto<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
    }

    public record StatsDto(Map<TaskStatus, Long> byStatus, long total, long overdue) {
    }
}
