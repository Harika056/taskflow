package com.harika.taskflow.config;

import com.harika.taskflow.domain.Role;
import com.harika.taskflow.domain.User;
import com.harika.taskflow.repo.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

/** Creates the first admin account so there is someone who can promote other users. */
@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedAdmin(UserRepository users, PasswordEncoder encoder,
                                @Value("${app.seed.admin-email}") String email,
                                @Value("${app.seed.admin-password}") String password) {
        return args -> {
            if (!users.existsByEmail(email)) {
                users.save(new User("Admin", email, encoder.encode(password), Role.ADMIN));
            }
        };
    }
}
