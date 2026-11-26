package com.pharmasync.domain.validation;

import java.time.LocalDate;

/**
 * FR8 & QA4: Enforces mandatory prescription metadata for Rx-only dispensing.
 */
public final class PrescriptionValidator {
    private PrescriptionValidator() {}

    public static void validateRequired(
        boolean requiresPrescription,
        String prescriberRegNumber,
        String patientName,
        LocalDate prescriptionDate,
        LocalDate currentBusinessDate
    ) {
        if (!requiresPrescription) {
            return;
        }
        if (prescriberRegNumber == null || prescriberRegNumber.trim().length() < 4) {
            throw new IllegalArgumentException("Valid prescriber registration number is required for Rx-only medicine");
        }
        if (patientName == null || patientName.trim().length() < 2) {
            throw new IllegalArgumentException("Patient name is required for Rx-only medicine");
        }
        if (prescriptionDate == null || prescriptionDate.isAfter(currentBusinessDate)) {
            throw new IllegalArgumentException("Valid non-future prescription date is required for Rx-only medicine");
        }
        if (prescriptionDate.isBefore(currentBusinessDate.minusMonths(6))) {
            throw new IllegalArgumentException("Prescription expired (older than 6 months)");
        }
    }
}
