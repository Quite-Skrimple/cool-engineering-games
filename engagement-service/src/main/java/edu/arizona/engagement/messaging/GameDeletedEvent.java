package edu.arizona.engagement.messaging;

import java.time.Instant;

/** This service's view of the event game-catalog-service publishes. */
public record GameDeletedEvent(Long gameId, Instant occurredAt) {
}
