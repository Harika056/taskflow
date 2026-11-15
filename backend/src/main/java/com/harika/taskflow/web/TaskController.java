package com.harika.taskflow.web;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.domain.TaskStatus;
import com.harika.taskflow.dto.Dto.*;
import com.harika.taskflow.service.TaskService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService tasks;

    public TaskController(TaskService tasks) {
        this.tasks = tasks;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@Valid @RequestBody TaskRequest req, @AuthenticationPrincipal AuthUser me) {
        return tasks.create(req, me);
    }

    @GetMapping
    public PageDto<TaskDto> list(@RequestParam(required = false) TaskStatus status,
                                 @RequestParam(required = false) Long assigneeId,
                                 @RequestParam(required = false) Long projectId,
                                 @RequestParam(required = false) String q,
                                 @RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "50") int size,
                                 @AuthenticationPrincipal AuthUser me) {
        return tasks.list(status, assigneeId, projectId, q, page, size, me);
    }

    @GetMapping("/mine")
    public PageDto<TaskDto> mine(@RequestParam(defaultValue = "0") int page,
                                 @RequestParam(defaultValue = "50") int size,
                                 @AuthenticationPrincipal AuthUser me) {
        return tasks.mine(page, size, me);
    }

    @GetMapping("/{id}")
    public TaskDto get(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        return tasks.get(id, me);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public TaskDto update(@PathVariable Long id, @Valid @RequestBody TaskRequest req) {
        return tasks.update(id, req);
    }

    @PatchMapping("/{id}/status")
    public TaskDto setStatus(@PathVariable Long id, @Valid @RequestBody StatusRequest req,
                             @AuthenticationPrincipal AuthUser me) {
        return tasks.setStatus(id, req.status(), me);
    }

    @PatchMapping("/{id}/assignee")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public TaskDto setAssignee(@PathVariable Long id, @RequestBody AssigneeRequest req) {
        return tasks.setAssignee(id, req.assigneeId());
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        tasks.delete(id);
    }
}
