package com.pharmasync.domain.packaging;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class PackagingCompositeTest {

    @Test
    void resolvesBoxToStripToTabletHierarchy() {
        PackComponent tablet = new BaseUnitLeaf("Tablet");
        PackComponent strip = new PackComposite("Strip", 10, tablet);
        PackComponent box = new PackComposite("Box", 10, strip);

        assertEquals(1, tablet.getBaseUnitFactor());
        assertEquals(10, strip.getBaseUnitFactor());
        assertEquals(100, box.getBaseUnitFactor());
        assertEquals(250, box.toBaseUnits(2) + strip.toBaseUnits(5));
    }
}
