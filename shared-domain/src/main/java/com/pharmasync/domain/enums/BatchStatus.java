package com.pharmasync.domain.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * State Pattern: Enforces valid batch lifecycle transitions (FR2, FR7).
 * Expired, Recalled, and Quarantined batches are strictly excluded from eligible sales.
 */
public enum BatchStatus {
    ACTIVE {
        @Override
        public boolean isEligibleForSale() {
            return true;
        }

        @Override
        public Set<BatchStatus> allowedTransitions() {
            return EnumSet.of(QUARANTINED, RECALLED, EXPIRED);
        }
    },
    QUARANTINED {
        @Override
        public boolean isEligibleForSale() {
            return false;
        }

        @Override
        public Set<BatchStatus> allowedTransitions() {
            return EnumSet.of(ACTIVE, RECALLED, EXPIRED);
        }
    },
    RECALLED {
        @Override
        public boolean isEligibleForSale() {
            return false;
        }

        @Override
        public Set<BatchStatus> allowedTransitions() {
            return EnumSet.of(EXPIRED);
        }
    },
    EXPIRED {
        @Override
        public boolean isEligibleForSale() {
            return false;
        }

        @Override
        public Set<BatchStatus> allowedTransitions() {
            return EnumSet.noneOf(BatchStatus.class);
        }
    };

    public abstract boolean isEligibleForSale();

    public abstract Set<BatchStatus> allowedTransitions();

    public BatchStatus transitionTo(BatchStatus target) {
        if (this == target) {
            return this;
        }
        if (!allowedTransitions().contains(target)) {
            throw new IllegalStateException(
                "Illegal batch state transition from " + this + " to " + target
            );
        }
        return target;
    }
}
