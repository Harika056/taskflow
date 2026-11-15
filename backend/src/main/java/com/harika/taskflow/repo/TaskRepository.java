package com.harika.taskflow.repo;

import com.harika.taskflow.domain.Task;
import com.harika.taskflow.domain.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {

    /** Loads assignee and creator in the same query so list pages do not trigger N+1 selects. */
    @Override
    @EntityGraph(attributePaths = {"assignee", "createdBy"})
    Page<Task> findAll(Specification<Task> spec, Pageable pageable);

    boolean existsByProjectId(Long projectId);

    boolean existsByCreatedById(Long userId);

    @Query("select t.status, count(t) from Task t group by t.status")
    List<Object[]> countAllByStatus();

    @Query("select t.status, count(t) from Task t where t.assignee.id = :userId group by t.status")
    List<Object[]> countByStatusForAssignee(@Param("userId") Long userId);

    long countByDueDateBeforeAndStatusNot(LocalDate date, TaskStatus status);

    long countByAssigneeIdAndDueDateBeforeAndStatusNot(Long assigneeId, LocalDate date, TaskStatus status);

    @Modifying
    @Query("update Task t set t.assignee = null where t.assignee.id = :userId")
    int clearAssignee(@Param("userId") Long userId);
}
