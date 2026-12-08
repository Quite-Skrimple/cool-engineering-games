package edu.arizona.catalog.messaging;

import java.time.Instant;

/** A game no longer exists. */
public record GameDeletedEvent(Long gameId, Instant occurredAt) {
}
