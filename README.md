# University Library Management System

Web-based University Library Management System and OpenAPI contract for SENG 321.

## Running the Backend (Sprint 2)

Requires Node.js 20 or later.

Install dependencies from the backend directory:

```bash
cd backend
npm ci
```

Run the backend unit tests:

```bash
npm test
```

Start the backend server:

```bash
npm start
```

The API is available at:

`http://localhost:8080/api/v1`

### Related Documentation

- US-06 Book availability & shelf location: [docs/sprint2/US-06-book-availability-shelf-location.md](docs/sprint2/US-06-book-availability-shelf-location.md)
- US-03 / US-04 Catalog management (add, edit, remove books and copies): [docs/sprint3/US-03-04-catalog-management.md](docs/sprint3/US-03-04-catalog-management.md)

## Automated Testing and Continuous Integration (Sprint 3)

The backend uses GitHub Actions to automate unit testing and code coverage checks.

### Running Tests and Coverage Locally

Requires Node.js 20 or later.

From the backend directory, run:

```bash
npm ci
npm test
npm run test:coverage
```

### GitHub Actions CI Pipeline

The CI workflow is located at:

`.github/workflows/backend-tests.yml`

The pipeline:

- Runs automatically on pushes and pull requests targeting the `develop` and `main` branches.
- Sets up Node.js 22.
- Installs dependencies using `npm ci`.
- Runs automated backend unit tests.
- Enforces a minimum code coverage threshold of 50% for statements, branches, functions, and lines.
- Publishes test and coverage summaries in GitHub Actions.
- Uploads coverage reports as workflow artifacts.

### Test and Coverage Results

The latest local test run completed successfully:

- **Unit tests:** 20 passed
- **Statements:** 92.94%
- **Lines:** 92.94%
- **Branches:** 88.75%
- **Functions:** 94.73%

All coverage metrics exceed the required 50% threshold.

### CI Workflow

GitHub Actions automatically validates backend tests and coverage on relevant repository changes.

