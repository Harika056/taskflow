package com.harika.taskflow;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.harika.taskflow.domain.Role;
import com.harika.taskflow.repo.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import java.util.Map;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TaskflowApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired UserRepository users;

    // ---- helpers ----

    private record Session(long id, String access, String refresh) {
    }

    private Session register(String name) throws Exception {
        String email = name + "-" + UUID.randomUUID() + "@test.dev";
        MvcResult res = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("name", name, "email", email, "password", "Passw0rd!x"))))
                .andExpect(status().isCreated()).andReturn();
        JsonNode body = json.readTree(res.getResponse().getContentAsString());
        return new Session(body.get("user").get("id").asLong(), body.get("accessToken").asText(),
                body.get("refreshToken").asText());
    }

    /** Promotes the user in the database, then logs in again so the token carries the new role. */
    private Session withRole(String name, Role role) throws Exception {
        Session s = register(name);
        var user = users.findById(s.id()).orElseThrow();
        user.setRole(role);
        users.save(user);
        MvcResult res = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", user.getEmail(), "password", "Passw0rd!x"))))
                .andExpect(status().isOk()).andReturn();
        JsonNode body = json.readTree(res.getResponse().getContentAsString());
        return new Session(s.id(), body.get("accessToken").asText(), body.get("refreshToken").asText());
    }

    private long createTask(Session manager, String title, Long assigneeId) throws Exception {
        Map<String, Object> req = new java.util.HashMap<>();
        req.put("title", title);
        req.put("priority", "HIGH");
        req.put("assigneeId", assigneeId);
        MvcResult res = mvc.perform(post("/api/tasks").header("Authorization", "Bearer " + manager.access())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(req)))
                .andExpect(status().isCreated()).andReturn();
        return json.readTree(res.getResponse().getContentAsString()).get("id").asLong();
    }

    private static String bearer(Session s) {
        return "Bearer " + s.access();
    }

    // ---- tests ----

    @Test
    void requestsWithoutTokenAreRejected() throws Exception {
        mvc.perform(get("/api/tasks")).andExpect(status().isUnauthorized());
    }

    @Test
    void registerThenReadOwnProfile() throws Exception {
        Session s = register("ada");
        mvc.perform(get("/api/users/me").header("Authorization", bearer(s)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MEMBER"));
    }

    @Test
    void duplicateEmailAndInvalidInputAreRejected() throws Exception {
        String body = json.writeValueAsString(Map.of("name", "dup", "email", "dup@test.dev", "password", "Passw0rd!x"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("name", "x", "email", "not-an-email", "password", "short"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void wrongPasswordIsUnauthorized() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", "nobody@test.dev", "password", "whatever123"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refreshTokenIssuesNewTokensButAccessTokenCannotBeUsedToRefresh() throws Exception {
        Session s = register("refresher");
        mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("refreshToken", s.refresh()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());
        mvc.perform(post("/api/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("refreshToken", s.access()))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void refreshTokenCannotBeUsedAsAccessToken() throws Exception {
        Session s = register("misuse");
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + s.refresh()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void memberCannotCreateTasksButManagerCan() throws Exception {
        Session member = register("member");
        Session manager = withRole("manager", Role.MANAGER);
        mvc.perform(post("/api/tasks").header("Authorization", bearer(member))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("title", "nope"))))
                .andExpect(status().isForbidden());
        createTask(manager, "allowed", member.id());
    }

    @Test
    void memberOnlySeesAndUpdatesTheirOwnTasks() throws Exception {
        Session manager = withRole("boss", Role.MANAGER);
        Session alice = register("alice");
        Session bob = register("bob");
        long aliceTask = createTask(manager, "alice task", alice.id());
        long bobTask = createTask(manager, "bob task", bob.id());

        mvc.perform(get("/api/tasks").header("Authorization", bearer(alice)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(aliceTask));

        mvc.perform(get("/api/tasks/" + bobTask).header("Authorization", bearer(alice)))
                .andExpect(status().isForbidden());

        mvc.perform(patch("/api/tasks/" + aliceTask + "/status").header("Authorization", bearer(alice))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mvc.perform(patch("/api/tasks/" + bobTask + "/status").header("Authorization", bearer(alice))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"DONE\"}"))
                .andExpect(status().isForbidden());

        mvc.perform(delete("/api/tasks/" + aliceTask).header("Authorization", bearer(alice)))
                .andExpect(status().isForbidden());
    }

    @Test
    void managerCanFilterByStatusAndReassign() throws Exception {
        Session manager = withRole("lead", Role.MANAGER);
        Session carol = register("carol");
        Session dave = register("dave");
        long id = createTask(manager, "move me", carol.id());

        mvc.perform(patch("/api/tasks/" + id + "/assignee").header("Authorization", bearer(manager))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"assigneeId\":" + dave.id() + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignee.id").value(dave.id()));

        mvc.perform(get("/api/tasks?status=TODO&assigneeId=" + dave.id()).header("Authorization", bearer(manager)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void onlyAdminCanChangeRoles() throws Exception {
        Session admin = withRole("root", Role.ADMIN);
        Session manager = withRole("mgr", Role.MANAGER);
        Session target = register("target");

        mvc.perform(patch("/api/users/" + target.id() + "/role").header("Authorization", bearer(manager))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"MANAGER\"}"))
                .andExpect(status().isForbidden());

        mvc.perform(patch("/api/users/" + target.id() + "/role").header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"MANAGER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MANAGER"));
    }

    @Test
    void statsReflectTaskStatuses() throws Exception {
        Session manager = withRole("stats-mgr", Role.MANAGER);
        Session eve = register("eve");
        long id = createTask(manager, "count me", eve.id());
        mvc.perform(patch("/api/tasks/" + id + "/status").header("Authorization", bearer(eve))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"DONE\"}"))
                .andExpect(status().isOk());

        MvcResult res = mvc.perform(get("/api/stats/summary").header("Authorization", bearer(eve)))
                .andExpect(status().isOk()).andReturn();
        JsonNode body = json.readTree(res.getResponse().getContentAsString());
        assertEquals(1, body.get("total").asInt());
        assertEquals(1, body.get("byStatus").get("DONE").asInt());
    }

    @Test
    void projectsCanBeCreatedByManagersAndBlockDeleteWhileTheyHaveTasks() throws Exception {
        Session manager = withRole("pm", Role.MANAGER);
        MvcResult res = mvc.perform(post("/api/projects").header("Authorization", bearer(manager))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Website\",\"description\":\"Relaunch\"}"))
                .andExpect(status().isCreated()).andReturn();
        long projectId = json.readTree(res.getResponse().getContentAsString()).get("id").asLong();

        mvc.perform(post("/api/tasks").header("Authorization", bearer(manager))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Design\",\"projectId\":" + projectId + "}"))
                .andExpect(status().isCreated());

        mvc.perform(delete("/api/projects/" + projectId).header("Authorization", bearer(manager)))
                .andExpect(status().isConflict());
    }
}
