# Instructions for AI coding agents (Codex)

Project: **Hospital Appointment and Billing System**, a college Database Systems mini project.
Read `docs/API_CONTRACT.md` and `README.md` before changing anything. The contract is the single source of truth for endpoints, fields, rules and screens.

## Stack (do not change it)
- Back end: Node.js 18+, Express, `mysql2/promise`, `dotenv`, `cors`. CommonJS (`require`). No ORM, no query builder, no TypeScript.
- Database: XAMPP MariaDB, database `hospital_db`, defined by `sql/schema.sql`. Connection values come from `.env`.
- Front end: plain HTML, CSS and JavaScript (ES modules) with Tailwind CSS from the CDN. No React, no bundler, no build step.
- Windows + PowerShell. Server runs on `http://localhost:3000`.

## Hard rules
1. **Never edit anything in `sql/`.** If the database must change, stop and say so in your final message.
2. Use `pool.query` with `?` placeholders for every SQL statement (not `pool.execute`). Never concatenate user input into SQL. Sort columns come from a whitelist.
3. Write the SQL out in full inside the route handlers (explicit JOINs, subqueries, GROUP BY, HAVING). The students must be able to read and explain every query in a viva. Add a one or two line comment above each query saying what it does and which concept it shows (JOIN, nested query, aggregate, GROUP BY, HAVING).
4. Do not invent endpoints, fields or behaviour. If the contract is unclear, choose the simplest option that fits it and list it under "Assumptions" in your final message.
5. Keep files small and readable: small functions, clear names, comments where the logic is not obvious.
6. Only touch the files named in the task. Do not install new packages unless the task says so. Do not change `.env`. Do not run `git commit` or `git push`.
7. After the work, start the server and test what you built (the `.http` file, `Invoke-RestMethod` or `curl.exe`). Report what you tested and what the results were.

## Folder ownership
- `server.js`, `routes/`: back end (Member 2). `public/`: front end (Member 3). `sql/`, `docs/`, `config/`: database (Member 1).
