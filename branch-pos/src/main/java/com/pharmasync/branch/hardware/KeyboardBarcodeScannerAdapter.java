package com.pharmasync.branch.hardware;

import org.springframework.stereotype.Component;

@Component
public class KeyboardBarcodeScannerAdapter implements BarcodeScannerAdapter {
    @Override
    public String normalizeScanInput(String rawInput) {
        if (rawInput == null) {
            return "";
        }
        return rawInput.replaceAll("[\\r\\n\\t\\s]+", "").trim();
    }
}
