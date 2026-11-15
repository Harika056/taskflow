package com.harika.taskflow.service;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.domain.*;
import com.harika.taskflow.dto.Dto.*;
import com.harika.taskflow.dto.Mapper;
import com.harika.taskflow.repo.ProjectRepository;
import com.harika.taskflow.repo.TaskRepository;
import com.harika.taskflow.repo.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.Map;

/**
 * Task rules:
 * ADMIN and MANAGER see and change every task. A MEMBER only sees tasks assigned to them
 * and can only move those between statuses.
 */
@Service
@Transactional(readOnly = true)
public class TaskService {

    private final TaskRepository tasks;
    private final ProjectRepository projects;
    private final UserRepository users;

    public TaskService(TaskRepository tasks, ProjectRepository projects, UserRepository users) {
        this.tasks = tasks;
        this.projects = projects;
        this.users = users;
    }

    @Transactional
    public TaskDto create(TaskRequest req, AuthUser me) {
        Task task = new Task(req.title().trim(), req.description(), req.priority(),
                project(req.projectId()), user(req.assigneeId()), users.getReferenceById(me.id()), req.dueDate());
        return Mapper.toDto(tasks.save(task));
    }

    public PageDto<TaskDto> list(TaskStatus status, Long assigneeId, Long projectId, String q,
                                 int page, int size, AuthUser me) {
        Long effectiveAssignee = me.isStaff() ? assigneeId : me.id();

        Specification<Task> spec = (root, query, cb) -> cb.conjunction();
        if (status != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("status"), status));
        }
        if (effectiveAssignee != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("assignee").get("id"), effectiveAssignee));
        }
        if (projectId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("project").get("id"), projectId));
        }
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.like(cb.lower(root.get("title")), like));
        }

        Page<Task> result = tasks.findAll(spec, PageRequest.of(Math.max(page, 0), UserService.clamp(size),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id"))));
        return new PageDto<>(result.map(Mapper::toDto).getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    public PageDto<TaskDto> mine(int page, int size, AuthUser me) {
        return list(null, me.id(), null, null, page, size, me);
    }

    public TaskDto get(Long id, AuthUser me) {
        Task task = find(id);
        requireVisible(task, me);
        return Mapper.toDto(task);
    }

    @Transactional
    public TaskDto update(Long id, TaskRequest req) {
        Task task = find(id);
        task.setTitle(req.title().trim());
        task.setDescription(req.description());
        if (req.priority() != null) {
            task.setPriority(req.priority());
        }
        task.setProject(project(req.projectId()));
        task.setAssignee(user(req.assigneeId()));
        task.setDueDate(req.dueDate());
        return Mapper.toDto(task);
    }

    @Transactional
    public TaskDto setStatus(Long id, TaskStatus status, AuthUser me) {
        Task task = find(id);
        requireVisible(task, me);
        task.setStatus(status);
        return Mapper.toDto(task);
    }

    @Transactional
    public TaskDto setAssignee(Long id, Long assigneeId) {
        Task task = find(id);
        task.setAssignee(user(assigneeId));
        return Mapper.toDto(task);
    }

    @Transactional
    public void delete(Long id) {
        tasks.delete(find(id));
    }

    public StatsDto stats(AuthUser me) {
        Map<TaskStatus, Long> byStatus = new EnumMap<>(TaskStatus.class);
        for (TaskStatus s : TaskStatus.values()) {
            byStatus.put(s, 0L);
        }
        boolean all = me.isStaff();
        for (Object[] row : all ? tasks.countAllByStatus() : tasks.countByStatusForAssignee(me.id())) {
            byStatus.put((TaskStatus) row[0], (Long) row[1]);
        }
        long total = byStatus.values().stream().mapToLong(Long::longValue).sum();
        LocalDate today = LocalDate.now();
        long overdue = all
                ? tasks.countByDueDateBeforeAndStatusNot(today, TaskStatus.DONE)
                : tasks.countByAssigneeIdAndDueDateBeforeAndStatusNot(me.id(), today, TaskStatus.DONE);
        return new StatsDto(byStatus, total, overdue);
    }

    // ---- helpers ----

    private void requireVisible(Task task, AuthUser me) {
        boolean assignedToMe = task.getAssignee() != null && task.getAssignee().getId().equals(me.id());
        if (!me.isStaff() && !assignedToMe) {
            throw ApiException.forbidden("You can only access tasks assigned to you");
        }
    }

    private Task find(Long id) {
        return tasks.findById(id).orElseThrow(() -> ApiException.notFound("Task"));
    }

    private Project project(Long id) {
        return id == null ? null : projects.findById(id).orElseThrow(() -> ApiException.notFound("Project"));
    }

    private User user(Long id) {
        return id == null ? null : users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }
}
