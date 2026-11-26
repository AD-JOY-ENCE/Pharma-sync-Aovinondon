package com.pharmasync.domain.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * State Pattern: Enforces valid inter-branch transfer lifecycle (FR6).
 */
public enum TransferStatus {
    DRAFT {
        @Override
        public Set<TransferStatus> allowedTransitions() {
            return EnumSet.of(DISPATCHED);
        }
    },
    DISPATCHED {
        @Override
        public Set<TransferStatus> allowedTransitions() {
            return EnumSet.of(IN_TRANSIT, RECEIVED);
        }
    },
    IN_TRANSIT {
        @Override
        public Set<TransferStatus> allowedTransitions() {
            return EnumSet.of(RECEIVED);
        }
    },
    RECEIVED {
        @Override
        public Set<TransferStatus> allowedTransitions() {
            return EnumSet.noneOf(TransferStatus.class);
        }
    };

    public abstract Set<TransferStatus> allowedTransitions();

    public TransferStatus transitionTo(TransferStatus target) {
        if (!allowedTransitions().contains(target)) {
            throw new IllegalStateException(
                "Invalid stock transfer transition from " + this + " to " + target
            );
        }
        return target;
    }
}
