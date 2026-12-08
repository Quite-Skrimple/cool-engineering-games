package edu.arizona.catalog;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.jms.UncategorizedJmsException;
import org.springframework.jms.core.JmsTemplate;

import edu.arizona.catalog.messaging.GameDeletedEvent;
import edu.arizona.catalog.messaging.GameEventPublisher;

class GameEventPublisherTest {

    private final JmsTemplate jmsTemplate = mock(JmsTemplate.class);
    private final GameEventPublisher publisher = new GameEventPublisher(jmsTemplate, Duration.ofMillis(1));
    private final GameDeletedEvent event = new GameDeletedEvent(5L, Instant.now());

    @Test
    void aBrokerThatComesBackStillGetsTheEvent() {
        UncategorizedJmsException down = new UncategorizedJmsException("cannot connect");
        doThrow(down).doThrow(down).doNothing().when(jmsTemplate).convertAndSend("ceg.game.deleted", event);

        publisher.publish(event);

        verify(jmsTemplate, times(3)).convertAndSend("ceg.game.deleted", event);
    }

    @Test
    void aBrokerThatStaysDownIsGivenUpOnWithoutFailingTheCaller() {
        doThrow(new UncategorizedJmsException("cannot connect"))
                .when(jmsTemplate).convertAndSend(anyString(), eq((Object) event));

        publisher.publish(event);

        // the first attempt and eight retries
        verify(jmsTemplate, times(9)).convertAndSend("ceg.game.deleted", (Object) event);
    }
}
