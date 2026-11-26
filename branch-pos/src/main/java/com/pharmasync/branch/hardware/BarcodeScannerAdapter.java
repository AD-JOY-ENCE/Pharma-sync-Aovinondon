package com.pharmasync.branch.hardware;

/**
 * Adapter Pattern (FR3, C8): Abstracts physical USB HID / serial barcode scanners.
 */
public interface BarcodeScannerAdapter {
    String normalizeScanInput(String rawInput);
}
