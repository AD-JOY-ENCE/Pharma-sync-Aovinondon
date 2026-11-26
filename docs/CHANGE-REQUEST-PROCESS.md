# Checkpoint Change Request Process (C10)

When an instructor issues a live or checkpoint change request during evaluation or defense:

1. **Triage & Impact Mapping**: Consult `docs/TRACEABILITY-MATRIX.md` to identify affected modules (`shared-domain`, `head-office`, `branch-pos`, `src/`).
2. **Domain-First Update**: Modify pure domain contracts/rules in `shared-domain` (and `src/utils/pharmaEngine.ts`) first so both Java and TypeScript rule engines stay aligned.
3. **Architecture Guardrail Check**: Run `./mvnw test` (which triggers ArchUnit `HeadOfficeArchitectureTest` and `BranchArchitectureTest`) and `npx --yes tsx --test src/utils/pharmaEngine.test.ts` to verify no module boundary or safety regression occurred.
4. **Document the Delta**: Record the exact instructor prompt, modified core files, newly created components, and verification output in `PROJECT-STATUS.md` without altering unrelated working features.
