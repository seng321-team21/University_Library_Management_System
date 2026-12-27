# SonarCloud analysis report

Project: [University_Library_Management_System on SonarCloud](https://sonarcloud.io/project/overview?id=seng321-team21_University_Library_Management_System)

Analysis: 27 December 2026, 14:54:38 TRT (11:54:38 UTC), `develop` @ [`e233f9c`](https://github.com/seng321-team21/University_Library_Management_System/commit/e233f9ca52d9b3c5b6db6edd215acc77ab841c9b). All PRs #86–#92 are merged. [GitHub Actions scan](https://github.com/seng321-team21/University_Library_Management_System/actions/runs/52104602466) · [Quality gate](https://sonarcloud.io/dashboard?id=seng321-team21_University_Library_Management_System&branch=develop).

| Metric | Result |
|---|---|
| Quality gate | Passed |
| Security issues / vulnerabilities | 0 open |
| Reliability issues / bugs | 0 open |
| Maintainability issues / code smells | 2 open |
| Security hotspots | 0 |
| Coverage (SonarCloud, backend and browser JS LCOV) | 92.1% |
| Duplicated lines | 0.6% |
| Security / reliability / maintainability rating | A / A / A |
| Estimated remediation effort (technical debt) | 10 minutes |
| Technical debt ratio (reported) | 0.0% |

## Technical debt

| File | Finding | Estimated effort |
|---|---|---|
| `backend/public/circulation.html:51` | tabindex on non-interactive element | 5 min |
| `backend/public/dashboard.html:48` | tabindex on non-interactive element | 5 min |

Both findings refer to named, horizontally scrollable borrowing-history regions. They remain open; removal of keyboard focus should not be done without checking keyboard accessibility. Review the markup and keyboard navigation in a follow-up.

## Notes

- PR #92 addresses the six findings from the earlier develop analysis: its new-code quality gate passed and the LCOV export now includes `backend/src` and `backend/public` without changing the quality gate.
- The merged develop quality gate passed (new-code coverage 87.2%, new-code duplication 1.8%, security/reliability/maintainability ratings A). This is different from the whole-project metrics above.
- The backend-only c8 report gives 97.82% line coverage and is a different scope from SonarCloud's 92.1%.
- Automatic analysis is disabled; CI is the analysis source. Measurements were retrieved from the SonarCloud API with the analysis revision checked before and after the query.
- Earlier findings on PR #84 were addressed in `af5a908` and the Dockerfile follow-up. The current results above supersede the earlier report snapshot.
