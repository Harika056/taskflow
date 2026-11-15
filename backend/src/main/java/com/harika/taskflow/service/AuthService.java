package com.harika.taskflow.service;

import com.harika.taskflow.config.JwtService;
import com.harika.taskflow.domain.Role;
import com.harika.taskflow.domain.User;
import com.harika.taskflow.dto.Dto.*;
import com.harika.taskflow.dto.Mapper;
import com.harika.taskflow.repo.UserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("Email already registered");
        }
        // Public sign-up always creates a MEMBER; an admin promotes people later.
        User user = users.save(new User(req.name().trim(), email, encoder.encode(req.password()), Role.MEMBER));
        return tokens(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User user = users.findByEmail(req.email().trim().toLowerCase())
                .orElseThrow(AuthService::badCredentials);
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw badCredentials();
        }
        return tokens(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse refresh(RefreshRequest req) {
        try {
            Claims claims = jwt.parse(req.refreshToken());
            if (!JwtService.REFRESH.equals(claims.get("type", String.class))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Not a refresh token");
            }
            User user = users.findById(Long.valueOf(claims.getSubject()))
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Unknown user"));
            return tokens(user);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
        }
    }

    private AuthResponse tokens(User user) {
        return new AuthResponse(jwt.accessToken(user), jwt.refreshToken(user), Mapper.toDto(user));
    }

    private static ApiException badCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
    }
}
