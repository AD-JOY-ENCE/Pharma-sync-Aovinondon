package com.pharmasync.domain.observer;

/**
 * Observer Pattern Subscriber interface for durable central update propagation.
 */
public interface CentralUpdateObserver {
    void onCentralUpdate(CentralUpdateEvent event);
}
