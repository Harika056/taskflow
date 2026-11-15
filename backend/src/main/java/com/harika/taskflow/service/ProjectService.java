package com.harika.taskflow.service;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.domain.Project;
import com.harika.taskflow.dto.Dto.PageDto;
import com.harika.taskflow.dto.Dto.ProjectDto;
import com.harika.taskflow.dto.Dto.ProjectRequest;
import com.harika.taskflow.dto.Mapper;
import com.harika.taskflow.repo.ProjectRepository;
import com.harika.taskflow.repo.TaskRepository;
import com.harika.taskflow.repo.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProjectService {

    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final UserRepository users;

    public ProjectService(ProjectRepository projects, TaskRepository tasks, UserRepository users) {
        this.projects = projects;
        this.tasks = tasks;
        this.users = users;
    }

    @Transactional
    public ProjectDto create(ProjectRequest req, AuthUser me) {
        Project p = new Project(req.name().trim(), req.description(), users.getReferenceById(me.id()));
        return Mapper.toDto(projects.save(p));
    }

    public PageDto<ProjectDto> list(int page, int size) {
        Page<Project> result = projects.findAll(
                PageRequest.of(Math.max(page, 0), UserService.clamp(size), Sort.by(Sort.Direction.DESC, "createdAt")));
        return new PageDto<>(result.map(Mapper::toDto).getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    public ProjectDto get(Long id) {
        return Mapper.toDto(find(id));
    }

    @Transactional
    public ProjectDto update(Long id, ProjectRequest req, AuthUser me) {
        Project p = find(id);
        requireOwnerOrAdmin(p, me);
        p.setName(req.name().trim());
        p.setDescription(req.description());
        return Mapper.toDto(p);
    }

    @Transactional
    public void delete(Long id, AuthUser me) {
        Project p = find(id);
        requireOwnerOrAdmin(p, me);
        if (tasks.existsByProjectId(id)) {
            throw ApiException.conflict("Project still has tasks; delete or move them first");
        }
        projects.delete(p);
    }

    private void requireOwnerOrAdmin(Project p, AuthUser me) {
        if (!me.isAdmin() && !p.getOwner().getId().equals(me.id())) {
            throw ApiException.forbidden("Only the project owner or an admin can do this");
        }
    }

    private Project find(Long id) {
        return projects.findById(id).orElseThrow(() -> ApiException.notFound("Project"));
    }
}
