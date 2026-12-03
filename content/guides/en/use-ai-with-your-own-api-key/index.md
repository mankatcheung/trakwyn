---
title: Use Trakwyn's AI with your own API key
description: Add an API key from an AI provider you already use, test it, set a monthly limit, and run your first AI check on a resume.
date: 2026-12-03
tags: [ai, settings]
feature: /features/ai-assistant
draft: true
---

Trakwyn's AI features, such as drafting a cover letter or checking a resume against a job, can run on your own account with an AI provider. This guide shows how to add your key, check that it works, put a monthly limit on it and use it once. It takes about five minutes.

## Before you start

You need an **API key** from an AI provider. You create it on the provider's own website, usually on a page called API keys. A key is a long string of letters and numbers that lets an app send requests on your account.

Two things are worth knowing first:

- The provider charges you for what you use, on your account with them. Check its pricing and how it handles your data before you add a key.
- A key is as sensitive as a password. Do not paste it into notes, emails or chat.

If you do not have a key yet, create one now and keep the page open. Most providers show a new key only once.

## 1. Open the AI settings

Select **Settings**, then **AI**. At the top, **Which AI answers** lists the providers Trakwyn will use and in what order. With no key yet, the **AI features** card below it shows a form for your first one.

![The AI settings page before any key has been added](./ai-settings.webp)

## 2. Add and test your key

1. Under **Provider**, choose the company your key comes from. The link under the list takes you to how that provider handles your data.
2. Paste the key into **API key**. It is shown as dots.
3. Leave **Model** empty to use the provider's default, or type the name of the model you want.
4. Select **Test**. When you see **Connection works.**, the key is good.
5. Select **Add key**.

Testing first saves you from finding out about a mistyped key later, in the middle of an application. If the test fails, copy the key again and check that you chose the matching provider.

If your provider is not in the list but offers an OpenAI-compatible service, choose **Custom (OpenAI-compatible)**. You will then need its base URL and a model name as well.

![The add key form with a hidden key and a successful test](./add-key.webp)

## 3. Set a monthly limit

Your new key now has its own row. Open the menu at the end of the row and select **Set limit**. Type a number of tokens or pick one of the suggested amounts, then select **Save limit**.

Tokens are the units AI providers count text in. The limit covers what you send and what comes back, across every AI feature in Trakwyn. Trakwyn pauses the key once you pass the limit, and it resets on the 1st of each month. Because a reply already being written is allowed to finish, usage can end a little above the number you set.

The limit is a safety net inside Trakwyn. It does not replace any spending controls your provider offers, so set those too if it has them.

![A key's row with the monthly token limit being set](./monthly-limit.webp)

## 4. Use it on a job application

Now put the key to work. This example checks how well a resume fits a job.

1. Open an application that has a job description and a resume.
2. In the application's menu, choose **Resumes**.
3. Next to a resume, select **Generate match**. If the resume was checked before, select its score, then **Regenerate**.

After a few seconds you see a score, a short summary, the keywords your resume already covers and the ones it is missing. Read the missing keywords against your real experience: add the ones that are true, and leave out the ones that are not.

![A resume match showing a score, matched keywords and missing keywords](./resume-match.webp)

## Tips

- **You can add more than one provider.** Use **Add provider** in the AI features card. **Which AI answers** at the top of the page sets the order Trakwyn tries them in.
- **Watch your usage.** Each key's row shows this month's requests and tokens once you have used it.
- **Add your own style.** **Custom instructions**, further down the page, are added to the prompt when Trakwyn writes cover letters and answers in the assistant.
- **Remove a key at any time** from the menu on its row. If you think a key has leaked, also delete it on the provider's website.
- **Treat AI output as a draft.** Check names, dates and claims before you send anything to an employer.

## Next: write a cover letter

With a provider set up, the AI helper can draft a letter for a specific role from your profile. [Tailor a cover letter to a job posting](/guides/tailor-a-cover-letter-to-a-job-posting) walks through it.

Ready to try it? Open **Settings** → **AI**, add your key, and run your first check on the job you care about most.
