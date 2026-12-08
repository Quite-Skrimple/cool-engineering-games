package edu.arizona.engagement.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jms.annotation.JmsListener;
import org.springframework.stereotype.Component;

import edu.arizona.engagement.service.EngagementCleanupService;

/**
 * Keeps this database in step with the other services, which it has no foreign keys to. Deleting twice
 * does no harm, so a redelivered message is safe. A failure rolls the delivery back and the broker
 * tries again.
 */
@Component
public class DomainEventListener {

    private static final Logger log = LoggerFactory.getLogger(DomainEventListener.class);

    private final EngagementCleanupService cleanupService;

    public DomainEventListener(EngagementCleanupService cleanupService) {
        this.cleanupService = cleanupService;
    }

    @JmsListener(destination = MessagingConfig.GAME_DELETED_TOPIC, subscription = "engagement-service-game-deleted")
    public void onGameDeleted(GameDeletedEvent event) {
        var removed = cleanupService.removeForGame(event.gameId());
        log.info("JMS received GameDeleted gameId={}: removed {} comment(s), {} reaction(s), {} library entry(ies)",
                event.gameId(), removed.comments(), removed.reactions(), removed.libraryEntries());
    }

    @JmsListener(destination = MessagingConfig.USER_DELETED_TOPIC, subscription = "engagement-service-user-deleted")
    public void onUserDeleted(UserDeletedEvent event) {
        var removed = cleanupService.removeForUser(event.userId());
        log.info("JMS received UserDeleted userId={}: removed {} comment(s), {} reaction(s), {} library entry(ies)",
                event.userId(), removed.comments(), removed.reactions(), removed.libraryEntries());
    }
}
