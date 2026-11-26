package com.pharmasync.branch.arch;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * C6: ArchUnit Architecture Boundary Tests ensuring Branch POS does not couple
 * to Head Office PostgreSQL repositories or services directly.
 */
@AnalyzeClasses(packages = "com.pharmasync.branch", importOptions = ImportOption.DoNotIncludeTests.class)
public class BranchArchitectureTest {

    @ArchTest
    static final ArchRule branch_must_not_depend_on_head_office =
        noClasses()
            .that().resideInAPackage("..branch..")
            .should().dependOnClassesThat()
            .resideInAPackage("..headoffice..");
}
