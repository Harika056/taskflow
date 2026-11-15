package com.harika.taskflow.config;

import com.harika.taskflow.domain.Role;

/** The authenticated caller, taken from the verified access token. */
public record AuthUser(Long id, String email, Role role) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }

    public boolean isStaff() {
        return role == Role.ADMIN || role == Role.MANAGER;
    }
}
