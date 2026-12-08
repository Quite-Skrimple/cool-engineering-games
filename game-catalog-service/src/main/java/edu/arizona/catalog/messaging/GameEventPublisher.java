package edu.arizona.catalog.messaging;

import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.jms.JmsException;
import org.springframework.jms.core.JmsTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Publishes catalog events to the JMS broker after the database change has committed, on a background thread
 * so the HTTP request never waits for the broker. While the broker is unreachable the send is retried with
 * growing pauses for about two minutes. Events still waiting are lost if this service restarts meanwhile
 * (a transactional outbox would close that gap).
 */
@Component
public class GameEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(GameEventPublisher.class);

    private final JmsTemplate jmsTemplate;
    private final RetryTemplate retry;

    public GameEventPublisher(JmsTemplate jmsTemplate,
            @Value("${app.events.first-retry-delay:PT1S}") Duration firstRetryDelay) {
        this.jmsTemplate = jmsTemplate;
        // 1s, 2s, 4s, 8s, 16s, then every 30s
        this.retry = new RetryTemplate(RetryPolicy.builder()
                .includes(JmsException.class)
                .maxRetries(8)
                .delay(firstRetryDelay)
                .multiplier(2)
                .maxDelay(Duration.ofSeconds(30))
                .build());
    }

    @Async
    @TransactionalEventListener
    public void publish(GameDeletedEvent event) {
        try {
            retry.invoke(() -> jmsTemplate.convertAndSend(MessagingConfig.GAME_DELETED_TOPIC, event));
            log.info("JMS sent GameDeleted gameId={} to topic {}", event.gameId(), MessagingConfig.GAME_DELETED_TOPIC);
        } catch (JmsException e) {
            log.error("JMS gave up publishing GameDeleted gameId={}: its comments, reactions and library entries "
                    + "remain. {}", event.gameId(), e.getMessage());
        }
    }
}
