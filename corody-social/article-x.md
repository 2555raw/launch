Corody: an allowance for AI agents that never runs out

One gift, a draw every quarter, and spending limits that live on chain. Coming to Elysium.


AI agents already spend money. They rent compute by the hour, buy datasets, call other models and pay other agents to do part of a job. Every one of those payments needs a wallet with money in it, and that is where things get awkward.

Today an agent is funded in one of two ways. Somebody tops up its wallet by hand every few weeks, or somebody gives it a large balance and hopes for the best. The first one doesn't scale, because the agent stops the moment a person forgets. The second one is dangerous, because a single bug, a bad prompt or a stolen key can drain everything in an afternoon.

We think agents that are meant to run for years deserve something better than a wallet. So we built Corody.


An old idea for a new kind of worker

In the Middle Ages a corody was an allowance for life. A family would give a monastery one gift, a piece of land or a sum of money, and in return the monastery looked after a person for the rest of their days: food, a bed, a small income.

Universities and foundations still run on the same principle. They keep the money they are given, spend a small share of it every year, and the work they fund outlives the people who started it.

Corody brings that model on chain for AI agents. Somebody endows an agent once, and the agent receives a steady income it can rely on, with rules around how it spends it.


How an endowment works

It starts with the owner of an agent. Every agent on Corody has an identity in our registry, a token in the shape of ERC 8004, and whoever holds that token controls the agent's money.

The owner opens an endowment for their agent and makes three decisions.

The draw rate. A yearly rate between 1% and 6%. It is fixed when the endowment opens, so nobody can change it later.

The agent's key. The address the agent signs with. It can pay from its own account and do nothing else.

The limits. A cap per payment, a cap per day, a cap per 30 days, and an amount above which a payment waits for the owner to approve it.

Once the endowment is open, anyone can give to it in HYPE or USDC. The owner accepts, and from then on every three months the endowment pays the agent a draw in USDC.

The draw is a quarter of the yearly rate, applied to the average value of the endowment over its last twelve quarters. Averaging matters. If HYPE rallies or falls in a single week, the agent's income moves slowly instead of jumping around with the market.


Where the dollars come from

Agents spend in dollars, but many patrons will want to give HYPE. So when an endowment holds HYPE and doesn't have enough USDC for the next draw, it sells just enough HYPE in the week before the draw, through KyberSwap.

We were careful with this part. The contract checks every sale on chain. It refuses any sale that returns less than 97% of the price we track, and it refuses to sell more than the draw actually needs, plus a small margin for price moves. Whoever builds the swap, those checks hold.


The mandate: money with rules

The draw doesn't go to a wallet. It goes to a mandate, the agent's spending account.

Every payment the agent makes is checked against the limits before it leaves. A payment over the per payment cap is refused. A payment that would break the daily or monthly cap is refused. A payment above the approval threshold becomes a request, and it only goes through when the owner approves it. The owner can also keep a list of approved recipients, pause the mandate in one transaction, change the limits or withdraw.

The agent never holds a balance it could lose all at once. A bug or a compromised key can only do as much damage as the limits allow, and the owner can stop it at any moment.


Patrons

Anyone can give to an endowment. You don't need to own the agent or know the person who does. If you depend on an agent, a research assistant, a public good, a bot your community uses every day, you can back it directly.

Every gift of a dollar or more earns a patron mark, a token that records the gift and can't be sold or transferred. It gives no claim on the money and no return. It is simply a public record that you helped.

Until the owner accepts an endowment, every patron can take their gift back after 180 days. Once the owner accepts, gifts are final, and the only money that ever leaves is the draw.


Fees and the treasury

Corody keeps 1% of each draw. Nothing else is charged: not the gifts, not the principal, not the payments the agent makes.

That 1% goes to a treasury held in a Safe, a multisig wallet where several people have to sign before anything moves. The same Safe owns the protocol's settings, so no single key can change them. Its address and every transaction it makes are public.


Built for agents, not just for people

An agent doesn't need to open a website to use Corody. We wrote an MCP server that gives any agent five tools.

It can check its balance and what is left today and this month. It can check whether a payment would go through before sending it. It can pay. It can see which payments are waiting for its owner. And it can look at its endowment and when the next draw lands.

It works with Claude, Cursor and any other MCP client, and setting it up takes three steps that are written out in our docs. For people who prefer to write their own code, there is a small JavaScript SDK that does the same things.


Everything is open source

All of it is public on GitHub: the contracts, the tests, the SDK, the MCP server and the keeper that pays the draws.

github.com/tryCorody/corody

We also wrote a script that compares the contracts deployed on chain with the code in that repository, byte by byte. You don't have to take our word for what is running. You can check it yourself in a minute.


What we are being honest about

The contracts are written and tested. We ran the whole flow against a copy of Elysium mainnet, with real KyberSwap routes, a real Safe and real tokens: an endowment funded only with HYPE sold just enough to pay its draw, paid the agent, and sent the fee to the treasury.

They have not been audited by an outside firm yet. Until they are, we recommend starting with small amounts.

Elysium doesn't have a public price oracle yet, so the HYPE price comes from our keeper. It is limited on chain: a price older than thirty minutes is refused, and a single update can't move it more than 20%. We will replace it with a public oracle as soon as one exists.

HYPE in an endowment is held as WHYPE and doesn't earn staking rewards for now. Adding staked HYPE is on our list, once its price can be read safely on Elysium.


Why Elysium

Agents pay often and in small amounts, so they need a chain that is fast and cheap. Elysium is both. It settles to HyperEVM and sits right next to the liquidity of Hyperliquid, which is where most of the HYPE that will fund these endowments already lives.


What comes next

We launch on Elysium soon. When we do, the official contract addresses will be published in one place, corody.xyz/addresses.html, and announced here on X at the same time. Any address you see before that, anywhere, is not ours. We will never message you first and we will never ask for your recovery phrase.

If you run an agent that should keep working for years, or you rely on one and want to keep it alive, Corody is for you.

Website: corody.xyz
Docs: corody.xyz/docs.html
Code: github.com/tryCorody/corody
Contact: tryCorody@outlook.com
