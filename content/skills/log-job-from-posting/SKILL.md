---
name: log-job-from-posting
description: Save a job posting to the user's Trakwyn board as a new application. Use when the user pastes a job description or link and asks to add, save, log or track the job.
metadata:
  scope: full
  tools: create_application create_note create_contact
---

# Log a job from a posting

Read a job posting the user gives you and save it to Trakwyn as an application. This skill writes to the user's account, so it asks before it saves anything.

Needs the Trakwyn MCP server, connected with a **full-access** token. A read-only token is refused by the write tools. If a write is refused, tell the user to reconnect with full access and stop.

## Steps

1. Get the posting text. If the user gave a link and you cannot open it, ask them to paste the text.
2. Pull out these fields. Leave a field out when the posting does not say, and never invent one:
   - company and role (both required)
   - location
   - salary range, as written in the posting
   - the link to the posting
   - where the user found it, for example LinkedIn
3. **Show the user the fields and ask them to confirm.** Also ask which status to use: `draft` if they have not applied, `applied` if they have. Do not save until they say yes.
4. Call `create_application` with the confirmed fields. Put the posting's description in `description`, trimmed to the parts about the role, requirements and benefits.
5. If the user wants a note, call `create_note` with the application's ID. Good uses are the key requirements, or why the user is interested.
6. If the posting names a recruiter or hiring manager, offer to add them. Call `create_contact` only if the user agrees, with the application's ID and the name, role and any email in the posting.
7. Tell the user what you saved: the company, role and status, and each note or contact added.

## Rules

- One posting at a time. Do not save several applications from one confirmation.
- Never change or remove an existing application. This skill only creates.
- Do not save the same job twice. If the user says it might already be on their board, tell them to check first.
- Do not put anything in a note or contact that is not in the posting or in what the user told you.
