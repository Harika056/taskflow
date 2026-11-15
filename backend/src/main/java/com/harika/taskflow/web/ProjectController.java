package com.harika.taskflow.web;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.dto.Dto.*;
import com.harika.taskflow.service.ProjectService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService projects;

    public ProjectController(ProjectService projects) {
        this.projects = projects;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectDto create(@Valid @RequestBody ProjectRequest req, @AuthenticationPrincipal AuthUser me) {
        return projects.create(req, me);
    }

    @GetMapping
    public PageDto<ProjectDto> list(@RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "50") int size) {
        return projects.list(page, size);
    }

    @GetMapping("/{id}")
    public ProjectDto get(@PathVariable Long id) {
        return projects.get(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public ProjectDto update(@PathVariable Long id, @Valid @RequestBody ProjectRequest req,
                             @AuthenticationPrincipal AuthUser me) {
        return projects.update(id, req, me);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal AuthUser me) {
        projects.delete(id, me);
    }
}
