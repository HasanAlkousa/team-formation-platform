# Team Formation Platform

A web app where people with early-stage ideas find collaborators with the right skills, and where people with skills find ideas worth joining. A matching engine ranks the candidates, explains every match in words and lets the idea owner decide how much each factor counts.

Individual project for a customer in the course **Individual Software Project (PA1414)** at Blekinge Institute of Technology (BTH), autumn 2026. It was built in three sprints, with a demo for the customer after each one, and all 13 of the customer's acceptance tests pass.

![Ranked candidates with adjustable weights](docs/candidates.png)

## Features

- Two kinds of accounts: idea owners post ventures with the roles and skills they need, and collaborators build a profile with skills, levels and availability
- Weighted matching on skills, availability, sector interest and commitment, with a written explanation for every match
- The idea owner can change the weights, and the ranking and the explanations update
- Candidates below a role's minimum availability are left out, while missing skills only lower the score
- Messaging opens only when both sides are interested
- A team gap view, drawn with d3, that shows which skills the team still lacks
- Secure login: salted scrypt password hashes, sessions in HttpOnly cookies, a limit on failed logins, and access checks so that users only see and change what they are allowed to

![Team gap analysis](docs/team-gaps.png)

## How it was built

I was the only developer and worked directly with the customer. I agreed the requirements with them, showed the result at each sprint demo, and tracked the work with GitHub issues and pull requests. The code was written with AI coding tools, and I owned the requirements, the testing and the code review.

The full requirements, user personas and what was built are in [docs/requirements.md](docs/requirements.md).

## Tech

- **Frontend:** React 18, React Router, Vite and d3
- **Backend:** Node.js and Express, with SQLite through Node's built-in `node:sqlite` module
- **Tests:** Node's built-in test runner

## Run it

Node.js 22.13 or newer. No database server is needed.

```bash
npm run install:all   # install all dependencies
npm run seed          # create the database with test data (run again to reset it)
npm run dev           # start the API on port 3001 and the web app
```

Then open http://localhost:5173. All test accounts use the password `demo1234` and log in with their first name followed by @example.com, for example `sara@example.com` (idea owner) or `amira@example.com` (collaborator).

```bash
npm test              # 20 automated tests of the matching rules and the API
```

## Project structure

- `server/` Node.js and Express backend with an SQLite database
  - `src/schema.sql` database tables
  - `src/seed.js` test data
  - `src/repository.js` database queries, interests, messages and team gaps
  - `src/matching.js` matching rules and written explanations
  - `src/auth.js` password hashing, login sessions and the limit on failed logins
  - `src/app.js` API routes, access control and input validation
  - `test/` automated tests
- `client/` React frontend built with Vite; the team gap view is drawn with d3
- `docs/` requirements and screenshots
