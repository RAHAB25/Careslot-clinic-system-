# Contributions

## RAHAB  (solo project, all roles)

**Team Lead / PM**
- Chose the project idea and scope, aligned it with SDG 3
- Planned the work in daily milestones and tracked it with feature branches and pull requests

**Backend**
- Designed the PostgreSQL schema with Prisma and wrote the migrations and seed scripts
- Built JWT authentication with roles and the guards that enforce them
- Built providers, availability, slot generation, appointments (booking with
  conflict checks, cancellation, status workflow) and the stats endpoint

**Frontend**
- Built the React and TypeScript client: auth, provider search, slot picker and
  booking, patient appointments, provider schedule and hours editor, admin table
  and analytics dashboard
- Wrote the shared API client, auth context and responsive styling

**QA and deployment**
- Wrote unit tests (mocked Prisma) and end-to-end tests against a test database
- Set up CI, deployed the API, database and client, and ran the regression pass

**Documentation**
- Wrote the README, DEPLOYMENT.md and the demo script

## Tools and assistance
(Describe honestly, for example: "Used an AI assistant (Claude) for guidance,
code suggestions and debugging; I reviewed, ran and adapted the code, and I can
explain every part of it.")

## Commit history
All work went through feature branches and pull requests into `main`.