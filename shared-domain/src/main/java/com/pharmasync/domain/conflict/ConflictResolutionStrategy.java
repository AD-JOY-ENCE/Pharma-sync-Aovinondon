package com.pharmasync.domain.conflict;

/**
 * Strategy Pattern (FR5): Deterministic resolution strategy for synchronization conflicts.
 */
public interface ConflictResolutionStrategy<C, R> {
    ConflictType supportedType();
    R resolve(C context);
}
