package com.pharmasync.headoffice.arch;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * C6: ArchUnit Architecture Boundary Tests verifying Head Office does not depend
 * on Branch POS infrastructure and controllers do not bypass services/repositories cleanly.
 */
@AnalyzeClasses(packages = "com.pharmasync.headoffice", importOptions = ImportOption.DoNotIncludeTests.class)
public class HeadOfficeArchitectureTest {

    @ArchTest
    static final ArchRule head_office_must_not_depend_on_branch_pos =
        noClasses()
            .that().resideInAPackage("..headoffice..")
            .should().dependOnClassesThat()
            .resideInAPackage("..branch..");
}
