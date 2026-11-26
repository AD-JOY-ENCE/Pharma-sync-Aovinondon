package com.pharmasync.domain.packaging;

/**
 * Composite Pattern Component (FR1): Represents any sellable unit in the
 * Box -> Strip -> Tablet packaging hierarchy, resolving cleanly to base units (tablets).
 */
public interface PackComponent {
    String getUnitName();
    int getBaseUnitFactor();
    int toBaseUnits(int quantity);
}
