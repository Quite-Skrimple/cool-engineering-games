package edu.arizona.catalog.messaging;

import java.time.Instant;

/** This service's view of the event identity-service publishes. */
public record UserDeletedEvent(Long userId, Instant occurredAt) {
}
