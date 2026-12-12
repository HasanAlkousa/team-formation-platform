# Requirements and status

The requirements for the Team Formation Platform as agreed with the customer, and what was built by the end of the third and last sprint.

## Project Aim and Objectives

The aim is to build a prototype of a two-sided platform where people with early-stage ideas can find collaborators with the right skills, and where people with skills can find ideas worth joining. Today teams form through who you already know, skills are described vaguely, and availability mismatches are discovered too late.

Objectives:
- Let users describe their skills, proficiency and real availability in a structured way.
- Let idea owners post ventures with the roles and skills they need, while controlling how much of the idea is public.
- Rank candidates and ventures with a weighted matching engine where every match is explained in words, and where the idea owner can adjust the weights.
- Open contact only when interest is mutual, so nobody is contacted uninvited.
- Show which skills a team is still missing through a visual gap analysis.

## User Personas

| Name | Characteristics | Needs and Expectations | How will they use the system? |
|---|---|---|---|
| Sara | 27, business background, has an app idea, low–medium technical skill | Find a developer and a designer who fit her idea and have enough time, without exposing the full idea publicly | Posts a venture with roles, reviews ranked candidates and their match reasons, shortlists and unlocks messaging on mutual interest |
| Ali | 23, computer science student, strong in React and Node.js, about 10 hours per week available | See only ideas that fit his skills and available time, and avoid being contacted uninvited | Builds a skill profile with proficiency and availability, browses ranked ventures, expresses interest |
| Emma | 40, manages start-up intake at an incubator, medium technical skill | An overview of applicants and of how well the matching performs | Uses the organiser dashboard, views match funnel metrics, exports data |
| Johan | 35, organises student hackathons | Form teams quickly within a fixed time window | Creates a time-boxed matching round with invite codes and follows team formation |

## Software Requirements

**Functional Requirements**

*Profiles and skills*
- FR1: Users can register, log in and log out.
- FR2: Users can add skills from a fixed list, with one of four levels: learning, familiar, competent or expert.
- FR3: Users can set availability, commitment level, location/remote preference and portfolio links.
- FR4: Users can control the visibility of their profile.

*Venture postings*
- FR5: Idea owners can create, edit and save drafts of a venture with pitch, stage and sector tags.
- FR6: Idea owners can define the roles sought and the skills required for each role.
- FR7: Ventures are public by default. The idea owner can choose staged disclosure per venture, where title, sector, stage, roles and compensation are public and the full description is unlocked on mutual interest.

*Matching*
- FR8: The system ranks candidates for a venture and ventures for a candidate using weighted scoring on skills, availability, sector interest and commitment.
- FR9: Every match shows a written explanation naming which skills matched, whether availability meets the minimum and whether the sector interest matches. Showing each factor's contribution is optional.
- FR10: The idea owner can adjust how much each factor counts on the ranked list, and the ranking and explanations update.
- FR11: A candidate below a role's minimum availability is excluded from matching, while missing skills only lower the score.

*Mutual interest*
- FR12: Both sides can express interest, shortlist and review.
- FR13: Messaging is unlocked only when interest is mutual.
- FR14: Each application follows a status lifecycle: interested, shortlisted, matched or declined.

*Team gap analysis*
- FR15: The system shows skill coverage against the roles needed and highlights unfilled roles.
- FR16: Idea owners can simulate adding a person to the team and see how coverage changes.

*Trust, events and administration*
- FR17: Users can report and block other users, and administrators have a moderation queue.
- FR18: Organisers can create time-boxed matching rounds with invite codes.
- FR19: Users can export and delete their own data.

**Non-Functional Requirements**
- NFR1: The system is built with JavaScript, using React for the frontend, Node.js for the backend, a relational database, and d3 for the gap analysis view.
- NFR2: Candidate and venture lists use pagination and lazy loading and stay responsive with large data sets.
- NFR3: Match computation is cached so that repeated searches do not recompute scores unnecessarily.
- NFR4: Passwords are hashed, sessions are secure, and all input is validated on the server side.
- NFR5: Role-based access control ensures users can only see data they are allowed to see.
- NFR6: Authentication and messaging endpoints are rate limited.
- NFR7: Personal data handling follows GDPR basics: consent, data export and deletion.

## Implementation Status (end of Sprint 3)

All 13 of the customer's acceptance tests are implemented. Requirements not listed as done were descoped because they are not part of the acceptance tests.

| Requirement | Status |
|---|---|
| FR1, FR6, FR8, FR9, FR10, FR11, FR13, FR15 | Done |
| FR2 | Done (the skill list is fixed in the seed data; there is no admin page for editing it) |
| FR3 | Done except portfolio links |
| FR5 | Creating a venture is done; drafts, editing and deleting are not implemented |
| FR12, FR14 | Done with the statuses interested, mutual, declined and in the team; no shortlist step |
| FR4, FR7, FR16, FR17, FR18, FR19 | Not implemented |
| NFR1, NFR4, NFR5, NFR6 | Done |
| NFR2, NFR3, NFR7 | Not implemented |
