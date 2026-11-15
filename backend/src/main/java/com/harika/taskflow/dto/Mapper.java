package com.harika.taskflow.dto;

import com.harika.taskflow.domain.Project;
import com.harika.taskflow.domain.Task;
import com.harika.taskflow.domain.User;
import com.harika.taskflow.dto.Dto.*;

/** Entity to DTO mapping. Call inside a transaction: lazy associations are read here. */
public final class Mapper {

    private Mapper() {
    }

    public static UserDto toDto(User u) {
        return u == null ? null : new UserDto(u.getId(), u.getName(), u.getEmail(), u.getRole());
    }

    public static ProjectDto toDto(Project p) {
        return new ProjectDto(p.getId(), p.getName(), p.getDescription(), toDto(p.getOwner()), p.getCreatedAt());
    }

    public static TaskDto toDto(Task t) {
        return new TaskDto(t.getId(), t.getTitle(), t.getDescription(), t.getStatus(), t.getPriority(),
                t.getProject() == null ? null : t.getProject().getId(),
                toDto(t.getAssignee()), toDto(t.getCreatedBy()), t.getDueDate(),
                t.getCreatedAt(), t.getUpdatedAt());
    }
}
