package com.harika.taskflow.service;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.domain.Role;
import com.harika.taskflow.domain.User;
import com.harika.taskflow.dto.Dto.PageDto;
import com.harika.taskflow.dto.Dto.UserDto;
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
public class UserService {

    private final UserRepository users;
    private final TaskRepository tasks;
    private final ProjectRepository projects;

    public UserService(UserRepository users, TaskRepository tasks, ProjectRepository projects) {
        this.users = users;
        this.tasks = tasks;
        this.projects = projects;
    }

    public UserDto me(AuthUser me) {
        return Mapper.toDto(find(me.id()));
    }

    @Transactional
    public UserDto updateMe(AuthUser me, String name) {
        User user = find(me.id());
        user.setName(name.trim());
        return Mapper.toDto(user);
    }

    public PageDto<UserDto> list(int page, int size) {
        Page<User> result = users.findAll(PageRequest.of(Math.max(page, 0), clamp(size), Sort.by("name")));
        return new PageDto<>(result.map(Mapper::toDto).getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    public UserDto get(Long id) {
        return Mapper.toDto(find(id));
    }

    @Transactional
    public UserDto setRole(Long id, Role role, AuthUser me) {
        if (id.equals(me.id())) {
            throw ApiException.conflict("You cannot change your own role");
        }
        User user = find(id);
        user.setRole(role);
        return Mapper.toDto(user);
    }

    @Transactional
    public void delete(Long id, AuthUser me) {
        if (id.equals(me.id())) {
            throw ApiException.conflict("You cannot delete your own account");
        }
        User user = find(id);
        if (tasks.existsByCreatedById(id) || projects.existsByOwnerId(id)) {
            throw ApiException.conflict("User still owns tasks or projects; reassign them first");
        }
        tasks.clearAssignee(id);
        users.delete(user);
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    static int clamp(int size) {
        return Math.min(Math.max(size, 1), 200);
    }
}
