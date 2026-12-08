package edu.arizona.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jms.config.JmsListenerEndpointRegistry;
import org.springframework.jms.core.JmsTemplate;
import org.springframework.jms.listener.DefaultMessageListenerContainer;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

import edu.arizona.catalog.model.entity.Game;
import edu.arizona.catalog.model.enums.ApprovalStatus;
import edu.arizona.catalog.repository.GameRepository;

import jakarta.jms.ConnectionFactory;
import jakarta.jms.JMSContext;
import jakarta.jms.JMSException;
import jakarta.jms.Message;
import jakarta.jms.TextMessage;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = "eureka.client.enabled=false")
class CatalogMessagingTest {

    private static final String ADMIN = TestTokens.bearer(900, "admin", "ADMIN");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private GameRepository games;

    @Autowired
    private JmsTemplate jmsTemplate;

    @Autowired
    private ConnectionFactory connectionFactory;

    @Autowired
    private JmsListenerEndpointRegistry listeners;

    @Test
    void deletingAGamePublishesGameDeleted() throws Exception {
        long id = save(7001L, ApprovalStatus.APPROVED).getId();

        try (JMSContext context = connectionFactory.createContext();
                var subscriber = context.createConsumer(context.createTopic("ceg.game.deleted"))) {
            mockMvc.perform(delete("/api/games/" + id).header("Authorization", ADMIN)).andExpect(status().isNoContent());

            Message message = subscriber.receive(5_000);
            assertThat(message).isNotNull();
            assertThat(message.getStringProperty("_type")).isEqualTo("GameDeleted");
            assertThat(((Number) JsonPath.read(body(message), "$.gameId")).longValue()).isEqualTo(id);
        }
    }

    @Test
    void aFailedDeletionPublishesNothing() throws Exception {
        try (JMSContext context = connectionFactory.createContext();
                var subscriber = context.createConsumer(context.createTopic("ceg.game.deleted"))) {
            mockMvc.perform(delete("/api/games/999999").header("Authorization", ADMIN)).andExpect(status().isNotFound());

            assertThat(subscriber.receive(500)).isNull();
        }
    }

    @Test
    void aDeletedCreatorsPendingGamesAreRejectedAndApprovedOnesStay() {
        long creator = 7002L;
        Long pending = save(creator, ApprovalStatus.PENDING).getId();
        Long approved = save(creator, ApprovalStatus.APPROVED).getId();
        Long someoneElses = save(7003L, ApprovalStatus.PENDING).getId();
        await().atMost(Duration.ofSeconds(20)).until(() -> listeners.getListenerContainers().stream()
                .allMatch(c -> ((DefaultMessageListenerContainer) c).isRegisteredWithDestination()));

        jmsTemplate.send("ceg.user.deleted", session -> {
            TextMessage message = session.createTextMessage(
                    "{\"userId\":%d,\"occurredAt\":\"2026-01-01T00:00:00Z\"}".formatted(creator));
            message.setStringProperty("_type", "UserDeleted");
            return message;
        });

        await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                assertThat(approvalOf(pending)).isEqualTo(ApprovalStatus.REJECTED));
        assertThat(approvalOf(approved)).isEqualTo(ApprovalStatus.APPROVED);
        assertThat(approvalOf(someoneElses)).isEqualTo(ApprovalStatus.PENDING);
    }

    private ApprovalStatus approvalOf(Long id) {
        return games.findById(id).orElseThrow().getApprovalStatus();
    }

    private Game save(Long creatorId, ApprovalStatus approval) {
        Game game = new Game();
        game.setTitle("Logic Gates");
        game.setGenre("Puzzle");
        game.setPlayableUrl("https://example.com/gates");
        game.setCreatorId(creatorId);
        game.setApprovalStatus(approval);
        return games.save(game);
    }

    private static String body(Message message) throws JMSException {
        return ((TextMessage) message).getText();
    }
}
