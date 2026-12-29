# How the planner gets online

Written December 21, 2026. The first publish was on December 22, 2026 and the steps below worked as written, with the two notes added under GitHub. Fix the page if a step ever turns out different.

## The whole thing in four lines

1. The project lives in a GitHub repository. That is the folder plus every change ever made to it.
2. A change is pushed to the `main` branch. GitHub runs every test and shows a green check or a red X.
3. Cloudflare sees the push, runs the rule tests itself, and if they pass it publishes the `app/` folder.
4. About a minute later students get the new version. Nothing else is involved.

The public site has no server and no database. Each student's plans are saved in their own browser. That is why many students at once costs nothing and cannot slow it down.

## Who owns what

Fill this in and keep it current. It is the first thing the next owner needs.

| Thing | Where | Owner today |
|---|---|---|
| The code and its history | GitHub repository `darora27/bme-planner`, public | Devan, GitHub name `darora27` |
| The published site | Cloudflare, a Worker named `bme-planner` | Devan's personal Cloudflare account |
| The address students use | `https://bme-planner.devanjarora.workers.dev`, the free address, for testing. No permanent address yet | Comes with the Cloudflare account |

A Worker is Cloudflare's word for one published project. This one holds files only and runs no code of its own.

## Setting it up, once

Done on December 22, 2026. Kept for whoever sets it up again under another account.

### 1. GitHub

In Terminal, from the project folder:

    git init -b main
    git add .
    git status                                     # read the list before going on
    git commit -m "BME course planner, first public version"

`git status` should not list `node_modules`, `backups`, any `.png` or any `.pdf`. Those are kept out by `.gitignore`. If a transcript or anything personal shows up in the list, stop and remove it first.

Two things came up the first time. Git would not commit until it knew a name and an email, which is `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`, once per computer. That email shows in the public history, and GitHub offers a private one under Settings, Emails. And GitHub does not take an account password from Terminal, so the push needs a sign in through the GitHub Desktop app or `gh auth login`.

Then make an empty public repository named `bme-planner` on github.com, with no README and no license because both are already here, and push:

    git remote add origin https://github.com/YOUR-NAME/bme-planner.git
    git push -u origin main

Open the repository's Actions tab and watch the first run. The first run on GitHub was on December 22, 2026. The rule tests passed and 83 of the 85 browser tests passed. The other two were tests that read the page a moment too soon on GitHub's faster machine, and both were changed that day to wait for the page. See "First publish" in HISTORY.md.

### 2. Cloudflare

1. In the Cloudflare dashboard open **Workers & Pages** and choose **Create application**.
2. Choose **GitHub**, sign in if asked, and allow Cloudflare to see the `bme-planner` repository only.
3. Name the project `bme-planner`. It has to match `name` in `package.json`, because that is the name the publish command uses.
4. Set three commands:

| Setting | Value | What it does |
|---|---|---|
| Build command | `npm test` | Runs every degree rule test. If one fails, nothing is published |
| Deploy command | `npm run deploy` | Publishes `app/` |
| Preview command | `npm run preview` | Gives a branch its own test link without touching the real site |

5. Choose **Save and Deploy**. When it finishes it shows the address, something like `bme-planner.YOUR-SUBDOMAIN.workers.dev`.

`npm run deploy` is one line in `package.json`. It runs Cloudflare's own command line tool, `cf`, at a fixed version, and tells it to publish the `app/` folder. `tests/test-online.js` fails if that line stops pointing at `app/`.

### 3. Check it

- Open the address. The planner should look and work exactly as it does from the folder.
- Move a class, reload, and see that it stayed.
- Press F12, open Network, reload. Every line should be the site's own address. `npm run test:paths` already checks this on every change.
- Your own plans will not be there. They were saved under the address you used on your computer. See the next section.

## The address, and why it should not change

A browser keeps saved plans separately for every web address. A plan made at one address does not exist at another, even if both show the same planner.

- Pick the permanent address before telling a whole class about it. Until then, tell testers their plans may not carry over.
- To carry a plan across, use **Save to a file** at the old address and **Open a file** at the new one. Both are under the plan name at the top left.
- `app/_headers` keeps the free `workers.dev` address out of search results, so students do not find the test address by accident.

Choices for the permanent address:

- **A domain of its own.** Open the Worker in the Cloudflare dashboard and go to its Domains tab. A domain can be bought there and is connected for you, or one the account already manages can be added.
- **A gatech.edu address.** Georgia Tech's OIT hosts sites for units and registered student organizations, and a staff advisor has to make the request. It is the most trusted option and the slowest. The same files work there, since it is only a folder of files.

## Day to day

    git pull
    # make a change, with a test
    npm test                  # about 30 seconds
    npm run test:paths        # about 10 minutes, the first time needs: npm install, npx playwright install chromium
    git add . && git commit -m "what changed and why"
    git push

Then look at two places. The commit on GitHub should get a green check. The Worker's Deployments tab on Cloudflare should show a new version.

**What stops a bad change.** Cloudflare will not publish if `npm test` fails. The browser tests run on GitHub at the same time and do not block Cloudflare, so a red X there means go and look. Once a second person is working on this, change the repository settings so that `main` only accepts pull requests whose checks passed. A pull request is a proposed change that someone else reads before it goes in. From then on nothing reaches students without every test passing and one other person reading it.

## Taking a change back

- **Fast.** In the Cloudflare dashboard open the Worker, then Deployments, find the last good version, open its three dot menu and choose Rollback. Cloudflare keeps the last 100 versions. Students get the old version back in about a minute.
- **Then properly.** `git revert` the commit and push, so the repository and the site match again. A rollback alone is undone by the next push.

Saved plans are not touched by either one. They live in the students' browsers.

## What `app/_headers` does

Cloudflare reads this file and attaches its lines to everything it serves. The browser then enforces them. `tests/paths/serve.js` sends the same lines, so every browser test runs under them.

| Line | In plain words |
|---|---|
| `Content-Security-Policy` | The page may only load and run its own files, and may only talk to its own address. If code on the page ever tried to send a plan or a transcript to another site in the background, the browser would refuse and report it |
| `X-Content-Type-Options: nosniff` | A file is only ever treated as the kind of file it says it is |
| `X-Frame-Options: DENY` | No other site can show the planner inside its own page |
| `Referrer-Policy: no-referrer` | When a student clicks a link to a Georgia Tech page, that page is not told where the student came from |
| `Permissions-Policy` | The page cannot ask for the camera, microphone or location |

Two limits, so nobody over-trusts it. A link the student clicks still opens, as it should. And `style-src` allows styles written inside the page, because the planner uses them everywhere. That cannot run code.

`tests/test-online.js` fails if anyone loosens these, and `tests/paths/online.spec.js` tries four ways of sending data out and checks the browser stops each one.

## Code that only runs inside Claude

`app/ui.js` has a few lines that look for `window.claude`. They sync plans and offer a CSV download when the planner is opened inside the Claude app. On the public site that object does not exist, so they do nothing. Rule 5 in `CLAUDE.md` is about this: the planner must work fully without it.

## If the first publish fails

- **The build log says the name does not match.** The Cloudflare project has to be named `bme-planner`, the same as `name` in `package.json`.
- **`npm test` fails on Cloudflare but passes here.** Read the log. The rule tests need only Node, and Cloudflare's builder has it.
- **The deploy command fails.** Publish once by hand to see the real message. This needs Node 22.19 or newer:

      npx cf@1.2.0 auth login
      npm run deploy

- **To check without publishing anything:** `npx cf@1.2.0 deploy ./app --dry-run` reads the folder and stops. This was run on December 21, 2026 and read the files without changing the project.

## Not done yet

These are in step 5 of `HANDOFF.md` and were left out on purpose to keep the first launch small.

- Opening with no internet on a second visit (a service worker). It also makes it easy to leave students stuck on an old version, so it wants care.
- Error reports. Any service for this is another site, so it needs a decision about rule 3 first.
- A "Something is wrong with this class" link. It needs somewhere to send people.
- The load test. Hosting like this does not slow down with more visitors, but nobody has measured it.

## Handing it over

1. Add the next owner while you still have access. On GitHub that is the repository's Settings, then Collaborators. On Cloudflare, open the Worker and use Invite.
2. Better, move the repository to a GitHub organization so it belongs to the project and not to one student. GitHub forwards the old address. Then reconnect the Worker to the moved repository under Settings, Builds.
3. Update the table at the top of this page.
