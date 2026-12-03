---
title: Ask the assistant about your job search
description: Ask questions about your own applications, then let the assistant propose a change that is only made when you confirm it.
date: 2026-12-03
tags: [ai]
feature: /features/ai-assistant
draft: true
---

Trakwyn's assistant can look through your own applications and answer questions about them. It can also suggest a change, such as adding a note, but it never makes one until you say so. This guide asks one question, requests one change and confirms it.

## Before you start

The assistant needs an AI provider to answer. This guide uses your own API key; [Use Trakwyn's AI with your own API key](/guides/use-ai-with-your-own-api-key) shows how to add one. Your questions, and the details the assistant looks up to answer them, are sent to that provider, and it may charge you for them.

## 1. Open the assistant

Select **Assistant**. A new conversation offers a few questions to start from, and your earlier conversations are listed in the sidebar.

![A new conversation in the assistant, with suggested questions](./assistant.webp)

## 2. Ask a question

Type your question in the box at the bottom and select **Send**. For example:

> Which applications am I interviewing for?

The assistant looks up your applications and answers from what it finds. Check anything you are going to act on against the application itself, because an AI can get things wrong.

![The assistant's answer listing the applications at the interviewing stage](./answer.webp)

## 3. Ask for a change

Ask in plain words, and name the application you mean:

> Add a note to my TechCorp application: ask how new engineers are onboarded.

Instead of making the change, the assistant shows a **Proposed change** card. Nothing has been saved yet. Read the card: it says what will change, on which application, and the text it will add.

![A proposed change card with Confirm and Dismiss buttons](./proposal.webp)

## 4. Confirm or dismiss

- Select **Confirm** to make the change. The card then says **Done**.
- Select **Dismiss** to discard the proposal. Nothing is changed.

A proposal you do not answer expires after 15 minutes. If you still want the change, ask for it again.

![The same card marked Done after it was confirmed](./confirmed.webp)

## 5. Check the result

Open the application, then choose **Notes**. The new note is there, and you can edit or delete it like any other.

![The application's notes, including the one the assistant added](./note.webp)

## Tips

- **Name things exactly.** "My TechCorp application" is easier to act on than "that job".
- **One change at a time** keeps each card easy to check.
- **The assistant cannot delete anything.** It can propose adding or updating things; to remove something, do it yourself.
- **Read the card, not only the reply.** The card shows what **Confirm** will do.
- **Come back later.** Select a conversation in the sidebar to pick it up again.

Ready to try it? Open **Assistant** and ask about the applications you are waiting on.
