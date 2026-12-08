package edu.arizona.catalog.messaging;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jms.annotation.JmsListener;
import org.springframework.stereotype.Component;

import edu.arizona.catalog.service.GameService;

/**
 * When an account is deleted, its games that were still waiting for review leave the administrator's queue.
 * Approved games stay playable.
 */
@Component
public class UserDeletedListener {

    private static final Logger log = LoggerFactory.getLogger(UserDeletedListener.class);

    private final GameService gameService;

    public UserDeletedListener(GameService gameService) {
        this.gameService = gameService;
    }

    @JmsListener(destination = MessagingConfig.USER_DELETED_TOPIC, subscription = "game-catalog-service-user-deleted")
    public void onUserDeleted(UserDeletedEvent event) {
        int rejected = gameService.rejectPendingGamesOf(event.userId());
        log.info("JMS received UserDeleted userId={}: rejected {} pending game(s)", event.userId(), rejected);
    }
}
