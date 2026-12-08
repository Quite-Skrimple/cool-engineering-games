package edu.arizona.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jms.config.JmsListenerEndpointRegistry;
import org.springframework.jms.core.JmsTemplate;
import org.springframework.jms.listener.DefaultMessageListenerContainer;
import org.springframework.test.context.TestPropertySource;

import edu.arizona.engagement.model.entity.Comment;
import edu.arizona.engagement.model.entity.LibraryEntry;
import edu.arizona.engagement.model.entity.Reaction;
import edu.arizona.engagement.model.enums.ReactionType;
import edu.arizona.engagement.repository.CommentRepository;
import edu.arizona.engagement.repository.LibraryEntryRepository;
import edu.arizona.engagement.repository.ReactionRepository;

import jakarta.jms.TextMessage;

/**
 * Publishes events through an in-memory broker in exactly the shape the other services send them (JSON text
 * plus a "_type" property) and checks that this service removes the matching rows.
 */
@SpringBootTest
@TestPropertySource(properties = "eureka.client.enabled=false")
class DomainEventListenerTest {

    private static final AtomicLong NEXT_ID = new AtomicLong(500_000);

    @Autowired
    private JmsTemplate jmsTemplate;

    @Autowired
    private JmsListenerEndpointRegistry listeners;

    @Autowired
    private CommentRepository comments;

    @Autowired
    private ReactionRepository reactions;

    @Autowired
    private LibraryEntryRepository library;

    @BeforeEach
    void waitForTheSubscriptions() {
        // a topic only keeps messages for subscriptions that already exist
        await().atMost(Duration.ofSeconds(20)).until(() -> listeners.getListenerContainers().stream()
                .allMatch(c -> ((DefaultMessageListenerContainer) c).isRegisteredWithDestination()));
    }

    @Test
    void aDeletedGameLosesItsCommentsReactionsAndLibraryEntries() {
        long gone = NEXT_ID.incrementAndGet();
        long kept = NEXT_ID.incrementAndGet();
        engage(1L, gone);
        engage(2L, gone);
        engage(1L, kept);

        publish("ceg.game.deleted", "GameDeleted",
                "{\"gameId\":%d,\"occurredAt\":\"2026-01-01T00:00:00Z\"}".formatted(gone));

        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            assertThat(comments.findByGameId(gone)).isEmpty();
            assertThat(reactions.findByGameId(gone)).isEmpty();
            assertThat(library.findByUserId(2L)).extracting(LibraryEntry::getGameId).doesNotContain(gone);
        });
        assertThat(comments.findByGameId(kept)).hasSize(1);
        assertThat(reactions.findByGameId(kept)).hasSize(1);
        assertThat(library.existsByUserIdAndGameId(1L, kept)).isTrue();
    }

    @Test
    void aDeletedUserLosesTheirOwnEntriesOnly() {
        long game = NEXT_ID.incrementAndGet();
        long leaving = NEXT_ID.incrementAndGet();
        long staying = NEXT_ID.incrementAndGet();
        engage(leaving, game);
        engage(staying, game);

        publish("ceg.user.deleted", "UserDeleted",
                "{\"userId\":%d,\"occurredAt\":\"2026-01-01T00:00:00Z\"}".formatted(leaving));

        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> {
            assertThat(library.findByUserId(leaving)).isEmpty();
            assertThat(comments.findByGameId(game)).extracting(Comment::getUserId).containsExactly(staying);
            assertThat(reactions.findByGameId(game)).extracting(Reaction::getUserId).containsExactly(staying);
        });
    }

    private void engage(long userId, long gameId) {
        Comment comment = new Comment();
        comment.setUserId(userId);
        comment.setGameId(gameId);
        comment.setBody("nice game");
        comments.save(comment);

        Reaction reaction = new Reaction();
        reaction.setUserId(userId);
        reaction.setGameId(gameId);
        reaction.setType(ReactionType.LIKE);
        reactions.save(reaction);

        LibraryEntry entry = new LibraryEntry();
        entry.setUserId(userId);
        entry.setGameId(gameId);
        library.save(entry);
    }

    private void publish(String topic, String type, String json) {
        jmsTemplate.send(topic, session -> {
            TextMessage message = session.createTextMessage(json);
            message.setStringProperty("_type", type);
            return message;
        });
    }
}
