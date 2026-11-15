package com.harika.taskflow.repo;

import com.harika.taskflow.domain.Project;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    boolean existsByOwnerId(Long ownerId);
}
