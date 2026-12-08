package edu.arizona.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import jakarta.jms.ConnectionFactory;
import jakarta.jms.JMSContext;
import jakarta.jms.Message;
import jakarta.jms.TextMessage;

/** The other services depend on the exact shape of this message, so the shape is checked here. */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "eureka.client.enabled=false",
        "app.bootstrap-admin.username=root",
        "app.bootstrap-admin.email=root@arizona.edu",
        "app.bootstrap-admin.password=Admin-test-12345",
        "spring.datasource.url=jdbc:h2:mem:identity-messaging;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE"
})
class UserDeletedMessageTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ConnectionFactory connectionFactory;

    @Test
    void deletingAnAccountPublishesUserDeleted() throws Exception {
        String admin = adminToken();
        long id = register("leaving-user");

        try (JMSContext context = connectionFactory.createContext();
                var subscriber = context.createConsumer(context.createTopic("ceg.user.deleted"))) {
            mockMvc.perform(delete("/api/users/" + id).header("Authorization", admin)).andExpect(status().isNoContent());

            Message message = subscriber.receive(5_000);
            assertThat(message).isNotNull();
            assertThat(message.getStringProperty("_type")).isEqualTo("UserDeleted");
            String json = ((TextMessage) message).getText();
            assertThat(((Number) JsonPath.read(json, "$.userId")).longValue()).isEqualTo(id);
            // nothing personal travels over the broker
            assertThat(json).doesNotContain("leaving-user");
        }
    }

    @Test
    void aRefusedDeletionPublishesNothing() throws Exception {
        String admin = adminToken();
        long adminId = ((Number) JsonPath.read(mockMvc.perform(get("/api/users/me").header("Authorization", admin))
                .andReturn().getResponse().getContentAsString(), "$.id")).longValue();

        try (JMSContext context = connectionFactory.createContext();
                var subscriber = context.createConsumer(context.createTopic("ceg.user.deleted"))) {
            mockMvc.perform(delete("/api/users/" + adminId).header("Authorization", admin)).andExpect(status().isConflict());

            assertThat(subscriber.receive(500)).isNull();
        }
    }

    private long register(String username) throws Exception {
        String body = mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"email\":\"%s@arizona.edu\",\"password\":\"password123\"}"
                                .formatted(username, username)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.id")).longValue();
    }

    private String adminToken() throws Exception {
        String body = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"root\",\"password\":\"Admin-test-12345\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(body, "$.accessToken");
    }
}
