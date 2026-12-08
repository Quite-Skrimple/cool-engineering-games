package edu.arizona.identity.messaging;

import java.time.Instant;

/** An account no longer exists. Carries only the id: subscribers have no use for the person's details. */
public record UserDeletedEvent(Long userId, Instant occurredAt) {
}
