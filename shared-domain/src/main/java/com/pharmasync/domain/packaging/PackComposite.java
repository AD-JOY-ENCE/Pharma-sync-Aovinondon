package com.pharmasync.domain.packaging;

import java.util.Objects;

/**
 * Composite Pattern Composite: Container pack (e.g., Strip containing 10 Tablets,
 * or Box containing 10 Strips = 100 Tablets).
 */
public final class PackComposite implements PackComponent {
    private final String unitName;
    private final int childCount;
    private final PackComponent childComponent;

    public PackComposite(String unitName, int childCount, PackComponent childComponent) {
        if (childCount <= 0) {
            throw new IllegalArgumentException("childCount must be positive");
        }
        this.unitName = Objects.requireNonNull(unitName, "unitName required");
        this.childCount = childCount;
        this.childComponent = Objects.requireNonNull(childComponent, "childComponent required");
    }

    @Override
    public String getUnitName() {
        return unitName;
    }

    @Override
    public int getBaseUnitFactor() {
        return childCount * childComponent.getBaseUnitFactor();
    }

    @Override
    public int toBaseUnits(int quantity) {
        if (quantity < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative");
        }
        return Math.multiplyExact(quantity, getBaseUnitFactor());
    }

    public PackComponent getChildComponent() {
        return childComponent;
    }

    public int getChildCount() {
        return childCount;
    }
}
