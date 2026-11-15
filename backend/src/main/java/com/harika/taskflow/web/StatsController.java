package com.harika.taskflow.web;

import com.harika.taskflow.config.AuthUser;
import com.harika.taskflow.dto.Dto.StatsDto;
import com.harika.taskflow.service.TaskService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
public class StatsController {

    private final TaskService tasks;

    public StatsController(TaskService tasks) {
        this.tasks = tasks;
    }

    @GetMapping("/summary")
    public StatsDto summary(@AuthenticationPrincipal AuthUser me) {
        return tasks.stats(me);
    }
}
