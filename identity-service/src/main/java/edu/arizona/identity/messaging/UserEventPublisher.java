package edu.arizona.identity.messaging;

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
 * Publishes account events to the JMS broker, only after the database change has committed, so subscribers
 * never act on a deletion that was rolled back. It runs on a background thread so the HTTP request never
 * waits for the broker. While the broker is unreachable the send is retried with growing pauses for about
 * two minutes. Events still waiting are lost if this service restarts meanwhile (a transactional outbox
 * would close that gap).
 */
@Component
public class UserEventPublisher {

    private static final Logger log = LoggerFactory.getLogger(UserEventPublisher.class);

    private final JmsTemplate jmsTemplate;
    private final RetryTemplate retry;

    public UserEventPublisher(JmsTemplate jmsTemplate,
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
    public void publish(UserDeletedEvent event) {
        try {
            retry.invoke(() -> jmsTemplate.convertAndSend(MessagingConfig.USER_DELETED_TOPIC, event));
            log.info("JMS sent UserDeleted userId={} to topic {}", event.userId(), MessagingConfig.USER_DELETED_TOPIC);
        } catch (JmsException e) {
            log.error("JMS gave up publishing UserDeleted userId={}: other services still hold this user's data. {}",
                    event.userId(), e.getMessage());
        }
    }
}
