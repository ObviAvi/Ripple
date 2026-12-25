# Ripple

**When a fact about a customer stops being true, Ripple finds everything in Klaviyo that still depends on it, and fixes it.**

**[Watch the demo video (3:46)](https://ripple-klaviyo.vercel.app/ripple-demo.mp4)**

**[Try it live](https://ripple-klaviyo.vercel.app)** with no sign-up or keys. Pick "Max passed away last week." and follow it through.

![The map: 21 places that depend on Max](docs/map.png)

## How it meets the judging criteria

| | In short | See for yourself |
|---|---|---|
| **Creativity** | Marketing tools help stores learn facts about customers. Ripple handles the moment a fact stops being true, and finds what depends on it even when the name never appears. Searching for "Max" finds 5 of the 21 places. | [The map](docs/map.png), [the dependency check](lib/plan.ts#L24) |
| **Use of Klaviyo** | Ripple reads profiles, lists, segments, flows, campaigns, templates and events. It writes the fix back to profiles, lists and flow email filters, and logs an event. | [Before and after in Klaviyo](#what-it-changes-in-klaviyo), [the API calls](lib/apply.ts) |
| **Technical execution** | AI does the reading. Ordinary code decides what to change, so the same reading always gives the same plan. It was tested on 60 customers against an answer key it never sees. | [Results](#does-it-work), [engine](lib/plan.ts#L75), [tests](test/ripple.test.ts), [answer key](test/answer-key.ts) |
| **Impact and completeness** | It works from message to undo in a Klaviyo test account. In the test, 243 wrong emails became 0, and 359 of 365 good ones still went out. | [Try it live](https://ripple-klaviyo.vercel.app), [who has this problem](#who-has-this-problem-and-what-it-costs), [what's simplified](#whats-simplified) |

## The problem

Sam has two dogs, Max and Bella. Max passes away, and Sam tells the store.

Someone can delete Max's name. But Sam is also in the "Large dog owners" segment, on the Big Dog Club list, and halfway through a refill flow for large breed food. None of those mention Max. Over the next 90 days, Sam would still get 9 emails that assume Max is alive.

The usual ways out are both bad. Searching for "Max" misses most of it. Unsubscribing Sam also ends every email about Bella.

The same thing happens when someone sells a bike, moves out of a house with a garden, or finishes a remodel. Klaviyo is very good at remembering facts. Ripple handles the moment they stop being true.

## Who has this problem, and what it costs

Any Klaviyo store that saves facts about its customers and builds emails on them: pets, bikes, homes, sizes, subscriptions. Often the person who hears the news works in support, and the person who can change the emails works in marketing. Klaviyo doesn't show either of them everything that depends on one fact.

- **Pet brands know it's a problem.** An agency that builds Klaviyo emails for them calls a pet's death ["the moment where a lot of pet brands get it badly wrong"](https://emailscales.com/guides/pet-food-subscription-marketing). Its advice is manual: exclude the customer from every relevant flow and campaign, then watch a test profile for 60 days.
- **Klaviyo users ask how to fix it.** In a [Klaviyo Community thread](https://community.klaviyo.com/marketing-30/how-to-remove-a-person-from-a-flow-3756) with over 2,800 views, a seller asks how to take one person out of a flow. One method in the accepted answer is to mark the profile by hand and add a filter to the flow. Ripple automates that method.
- **Wrong emails lose subscribers.** In a [2026 survey of 1,000 UK consumers](https://www.optimizely.com/company/press/uk-survey-irrelevant-marketing), 35% said a poor or irrelevant experience makes them more likely to unsubscribe.

This is what each choice costs for Sam over the next 90 days:

| | Emails about Max | Good emails Sam still gets, of 7 |
|---|---|---|
| Do nothing | 9 | 6 |
| Unsubscribe Sam | 0 | 0 |
| **Ripple** | **0** | **7** |

By hand, someone would have to check 21 places, and only 5 of them mention Max.

A new store needs one AI read of its setup and no new code, as long as it uses [the filters and triggers Ripple supports](#whats-simplified). The bike shop in the app works that way. I haven't tried Ripple with a real store yet, so that is the next step.

## What it does

1. **Message.** Paste what the customer wrote. Ripple works out what is no longer true. If it isn't sure, it suggests a question to ask and changes nothing.
2. **Map.** See every profile field, segment, list, flow and campaign that rests on the old fact, and which ones are still right.
3. **Review.** See the few changes that fix all of it. Nothing happens until a person approves.
4. **Next 90 days.** Compare the customer's inbox before and after. One click undoes the update.

![Sam's next 90 days, before and after](docs/timeline.png)

## What it changes in Klaviyo

These are screenshots from the Klaviyo test account, before and after approving Sam's update on December 24, 2026. Sam was put back afterwards with Undo, and all 17 profile fields matched the original.

**The profile.** Max's fields are gone. Bella's are untouched. These are the first 10 fields of each.

![Sam's profile fields in Klaviyo, before and after](docs/klaviyo-profile.png)

**Lists and segments.** Ripple takes Sam off the Big Dog Club list. Klaviyo then updated the three segments by itself, in about 8 minutes.

![Sam's lists and segments in Klaviyo, before and after](docs/klaviyo-groups.png)

**Flows Sam is already in.** Each large breed refill email has a filter that skips anyone whose `ripple_paused` field names this flow. Ripple added the filter the first time it paused the flow. Approving Sam's update sets that field for Sam only.

![The filter Ripple added to a flow email](docs/klaviyo-flow-filter.png)

**A record.** A "Ripple Update" event on Sam's profile says what changed, without the reason.

![The Ripple Update event](docs/klaviyo-event.png)

## Run it

You need Node 22.18 or newer. No keys or accounts are needed.

```
npm install
npm run demo
```

Open http://localhost:3000 and pick an example message. The [live demo](https://ripple-klaviyo.vercel.app) is this same mode. It uses a saved copy of a real Klaviyo account filled with made-up data, plus saved AI answers for the example messages. The tracing and the 90-day comparison run for real.

```
npm test            # the engine
npm run accuracy    # the 60-customer comparison below
```

The [test workflow](.github/workflows/test.yml) runs the type check, tests and build on every push.

### Run it against Klaviyo

Use an empty Klaviyo account. A free one is enough. Copy `.env.example` to `.env` and add a Klaviyo private key with full access and an OpenAI key.

```
npm run seed         # creates the sample store. Flows and campaigns stay drafts, so nothing is sent
npm run snapshot     # saves what Ripple reads. New events can take several minutes to appear in Klaviyo
npm run read-store   # the AI reads the store's setup once
npm run demo
```

Approving an update now changes the real profile, list and flow emails in that account.

## How it works

**AI does two reading jobs. Ordinary code does the rest.**

- **Reading the store, once.** The model looks at every trigger, audience and email and writes down what each one assumes, such as "a pet eats Large Breed Kibble" or "at least two pets". This is how Ripple knows that the "Big Dog Club" list is about owning a large dog.
- **Reading the customer's message.** The model decides what is gone, or says that it can't tell.
- **Everything else is code:** which fields change, who leaves which segment, what sends in the next 90 days, and what gets written to Klaviyo. The same input always gives the same plan.

### Klaviyo features used

| Need | API |
|---|---|
| Learn how the store works | Segment and flow definitions, campaigns, audiences, variations, templates, lists |
| Know what a customer is partway through | Events and metrics |
| Correct the customer | Profile update with `patch_properties.unset`, which removes fields completely |
| Leave a list | List relationships |
| Stop a flow the customer is already in | Flow action update, which adds a filter to each email |
| Hold back a campaign | A "Ripple hold" segment, excluded from the campaign audience |
| Leave a record | A "Ripple Update" event on the profile |

The flow fix was the hard one. Changing a profile doesn't remove someone from a flow that an order started, and the API has no call for removing one person. Klaviyo does check each email's own filters right before sending. So Ripple adds one filter to those emails, "skip if this flow is paused for the customer", and marks only that customer as paused. Checks go in before the profile changes. Each flow needs this once.

## Does it work?

60 made-up customers each lose a pet, over the same 90 days:

| | Wrong emails still sent, of 243 | Good emails lost, of 365 |
|---|---|---|
| **Ripple** | **0** | **6** |
| Search for the pet's name | 182 | 0 |
| Block all marketing | 0 | 365 |

- It understood all 60 messages, and correctly left things alone for 30 tricky ones, such as "we lost one of them" or a dog that is only unwell.
- A different AI model wrote the test messages. The answer key works from the original pet records, which Ripple never sees.
- Ripple's segment results matched Klaviyo's own in 299 of 300 checks. The other was a customer edited minutes earlier, whose segment Klaviyo hadn't updated yet.
- A second store, a bike shop, runs on the same engine with no changes.

**Keep in mind:** this is one sample store, built by the same person as the tool, so a real store would be messier. These numbers show the approach works, not how it would score everywhere.

**The 6 lost emails** come from homes with two dogs in the same joint care flow. A Klaviyo filter can pause that flow for a customer, but not for one of their dogs. Ripple warns about this before approval.

## Privacy

Ripple saves one neutral sentence, such as "Max is no longer a current pet." It doesn't save the customer's message or the reason in Klaviyo. The message is sent to OpenAI to be read, with response storage turned off.

## What's simplified

- It supports the triggers, filters and steps the sample stores use. Anything else stops with an error instead of a guess.
- The 90 days cover emails that are already scheduled or triggered. They don't predict new orders.
- The sample flows and campaigns are drafts, and Ripple treats them as if they were live. No real emails were sent.
- The store's calendar is fixed at January 4, 2027, so results are the same on any day.
- There is one demo customer per store and no login. The bike shop is a local file, not a Klaviyo account.
- Klaviyo updated the profile right away in testing, but took from 4 to more than 9 minutes to move customers between segments.

## AI, tools and materials

- **In the product:** OpenAI `gpt-6.3-astra`, with structured outputs. Without a key, the app uses saved answers.
- **In testing:** OpenAI `gpt-6.2-sol` wrote the 89 test messages other than Sam's.
- **Photos:** made with OpenAI `gpt-image-2.6-sunburst`. The dogs, bikes and other photos in the app and video aren't real.
- **Building it:** written with Claude Code.
- **Third-party:** Next.js, React, TypeScript, and the Host Grotesk font (SIL Open Font License).
- **Demo video:** made in HTML and rendered with my own animation tool. Music: "New Growth" track by Bigvegie (freesound.org/s/572449, CC0). The video also shows two planned features that aren't in the app yet: one-click connect, and reading messages straight from a support inbox. Today you add an API key and paste the message. The section with the real app uses real screenshots of the app and the Klaviyo test account, cropped and highlighted so they're easier to read. The Klaviyo name, logo and colors belong to Klaviyo. This is an independent hackathon project.
- **Data:** every store, customer and order is made up.
