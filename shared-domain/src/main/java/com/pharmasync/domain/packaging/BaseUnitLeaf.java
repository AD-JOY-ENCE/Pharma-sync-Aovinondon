package com.pharmasync.domain.packaging;

/**
 * Composite Pattern Leaf: Base dispensing unit (e.g., 1 Tablet or 1 Capsule).
 */
public final class BaseUnitLeaf implements PackComponent {
    private final String unitName;

    public BaseUnitLeaf(String unitName) {
        this.unitName = unitName == null || unitName.isBlank() ? "Tablet" : unitName;
    }

    @Override
    public String getUnitName() {
        return unitName;
    }

    @Override
    public int getBaseUnitFactor() {
        return 1;
    }

    @Override
    public int toBaseUnits(int quantity) {
        if (quantity < 0) {
            throw new IllegalArgumentException("Quantity cannot be negative");
        }
        return quantity;
    }
}
