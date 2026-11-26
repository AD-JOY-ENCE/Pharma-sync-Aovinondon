package com.pharmasync.domain.sync;

/**
 * Command Pattern (FR4, C8): Encapsulates a synchronized state mutation
 * that can be serialized to the outbox and replayed deterministically.
 */
public interface SyncCommand<R> {
    OperationType getOperationType();
    String getEntityId();
    R execute();
}
