# SonarCloud analysis report

Project: [University_Library_Management_System on SonarCloud](https://sonarcloud.io/project/overview?id=seng321-team21_University_Library_Management_System)

Analysis: GitHub Actions workflow `.github/workflows/sonarcloud.yml`, run on PR #84 and on `develop`.

| Metric | Result |
|---|---|
| Quality gate | Passed |
| Security issues | 0 open |
| Reliability issues | 0 open |
| Maintainability issues | 0 open |
| Coverage (LCOV via c8) | 96.8% |
| Duplications | 0.0% |

## Notes

- Coverage is computed from `backend/test` with `npm run test:coverage` and uploaded through `sonar-project.properties`.
- Automatic analysis was disabled in SonarCloud so that the CI analysis is the single source of results.
- Earlier findings on PR #84 (Security 5, Reliability 0) were fixed in commit `af5a908` and the Dockerfile follow-up commit.
