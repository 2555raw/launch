# Privacy Policy

Last updated: December 30, 2026

This Privacy Policy explains what information Forgotn ("Forgotn", "we", "us") processes when you use the website at forgotn.xyz and the chat application (the "Service"), why, for how long, and what choices you have.

Forgotn is built to keep as little as possible. We do not store your conversations, we do not use analytics or advertising trackers, and we do not sell personal information. Some information is still processed to run the Service, and some third parties, such as our hosting provider, keep their own technical records. This policy describes both.

## 1. Summary

| Topic | How Forgotn handles it |
|---|---|
| Conversations and files | Not stored. They exist only in your open browser tab and, while an answer is generated, in server memory. |
| Conversation history and memory | None. Every chat starts empty. |
| Analytics, ads and tracking | None. |
| Account data | A random ID and one-way codes of your sign-in identifier, so we can recognize your account. |
| Payments | If you buy a plan: an order record (plan, price, status, dates). Paid in crypto through NOWPayments; no card or wallet keys. |
| Browser storage | No localStorage, sessionStorage or IndexedDB. Two essential cookies at most. |
| Selling or sharing for ads | Never. |

## 2. Information we process

### 2.1 Account information

When you create an account we store, in a database on our server:

- a random account ID and the sign-in method you used (wallet, passkey or secret phrase);
- a keyed hash (HMAC) of your identifier, meaning your wallet address or passkey ID. We do not store the identifier itself in readable form;
- for secret-phrase accounts, a one-way verifier (scrypt) of the phrase. We cannot recover the phrase from it;
- the date the account was created and the date of your last sign-in;
- the number of free messages the account has used. This is a number only, never what you asked;
- if you buy a plan: the plan, when it ends and the credit left (see 2.7).

### 2.2 Sessions

When you sign in, we store a one-way hash (SHA-256) of your session token, your account ID and an expiry time. Sessions expire after 24 hours by default.

### 2.3 Passkeys

If you use a passkey, its private key stays on your device (computer, phone or password manager) and never reaches us. We store only the passkey's ID, its public key and a signature counter, linked to your random account ID. A passkey holds no name or email: the label you see on your device is just "Forgotn account".

### 2.4 Conversations, prompts and files

Your messages, the model's answers and any files you attach are processed only to generate the answer you asked for. They are held in your browser tab and, during generation, in the server's memory. They are not written to our database, our files or our logs. PDF files are read in server memory and discarded.

### 2.5 Technical logs

Each request produces one technical log line containing at most: the time, a random request ID, the method and route, the status code, the duration, the size of the request and response in bytes, the type of model provider, and a short status note. Log lines never contain message text, file names, account identifiers or IP addresses. The most recent lines can be viewed in the Privacy panel of the chat.

### 2.6 Wallet and blockchain data

Signing in with a wallet means signing a text message. No transaction is sent and nothing is written to the blockchain. To show balances or to check access requirements, our server queries a public Robinhood Chain RPC service for your address. The address is not stored in readable form or logged by us. Information on a public blockchain, including balances and transaction history, is visible to anyone.

### 2.7 Payments and plans

If you buy a plan, we keep an order record linked to your account: a random order ID, the plan, the price in US dollars, the payment status, the payment ID from NOWPayments, and the dates. Your account also stores which plan you have, when it ends, and how much credit is left. We do not receive or store card numbers, wallet keys or seed phrases. The coin, amount, sending address and transaction are handled by NOWPayments, and the transaction is recorded on a public blockchain, where anyone can see it.

## 3. How we use information

We use the information above only to:

- create and secure your account and keep you signed in;
- generate answers to your messages;
- apply free-message and rate limits and prevent abuse;
- operate, maintain and protect the Service.

We do not use your conversations to train AI models, to build profiles or for advertising.

## 4. Legal bases

Where data protection laws such as the GDPR apply, we process account and session data because it is necessary to provide the Service you request (performance of a contract), and technical logs and abuse prevention because we have a legitimate interest in keeping the Service secure and working.

## 5. Cookies

We use only essential cookies. They are HttpOnly, so scripts on the page cannot read them.

| Cookie | Purpose | Duration |
|---|---|---|
| Session cookie | Keeps you signed in. Holds a random token. | Until you sign out, or 24 hours |
| `umbra_lang` | Remembers the interface language (English or Chinese). Set only if you change it. | 1 year |
| `forgotn_pk` | Holds a one-time passkey challenge while you sign in with a passkey. | 5 minutes |

We do not use analytics, advertising or third-party cookies.

## 6. AI models and other third parties

- **Built-in model.** By default, answers come from a model that runs on our own server. Your conversation is not sent to any AI company.
- **External models.** If you turn off Private mode and choose an external model, the active conversation is sent to that provider each time you send a message. Through OpenRouter, it goes first to OpenRouter and then to the company that runs the model (for example OpenAI, Anthropic or Google). Each of them processes it under its own privacy policy and may keep it for a limited time, for example for abuse monitoring. External models are clearly labeled, and Private mode, which blocks them, is on by default.
- **Your own API key.** You can paste your own key for the external provider in Models. It is kept only in the open tab's memory, sent with each message so our server can pass it to that provider, and never saved, logged or shown again. Closing the tab forgets it. Requests made with your key are billed to you by that provider and fall under its terms and privacy policy.
- **Payments.** Plans are paid through NOWPayments, which processes the payment under its own terms and privacy policy and may ask for more information to meet its legal duties. We send it only the order ID, the plan name and the price.
- **Hosting.** The Service is hosted by Railway in the United States. Railway processes network traffic and keeps its own infrastructure logs, which may include IP addresses and requested paths, but not the content of your messages.
- **Blockchain RPC.** The operator of the Robinhood Chain RPC sees our server's IP address and the address being queried.
- **Voice dictation.** If you use the microphone button, your browser's speech recognition may send the audio to its maker (for example Google or Microsoft) to be transcribed. The app asks before turning it on.

We do not sell personal information and do not share it for advertising.

## 7. International transfers

Our servers are located in the United States. If you use the Service from another country, your information is processed in the United States, and, if you choose an external model, wherever that provider operates.

## 8. Retention

| Data | Kept for |
|---|---|
| Conversations and files | Not kept. Gone when you close or reload the tab. |
| Account record | Until you delete the account. |
| Sessions | Until sign-out, wipe or expiry (24 hours by default). |
| Our technical logs | As long as the hosting provider keeps service logs. |
| Payment records | Until you delete the account. NOWPayments keeps its own records of the payment under its policy, and the transaction stays on the public blockchain. |

## 9. Your choices and rights

- **Delete a chat:** use the trash icon in the chat. It is removed from the tab at once.
- **Wipe the whole session:** in the Privacy panel. It stops running answers, deletes the session and asks the browser to clear the site's data.
- **Sign out of all sessions** or **delete your account:** in the account menu. Deleting the account removes the account record and its sessions.

Depending on where you live, you may have the right to access, correct, delete or export your personal data, to object to or restrict its processing, and to complain to a data protection authority. Because we hold very little data, most of these rights can be exercised directly in the Service. For anything else, contact us (see section 13).

## 10. Security

We protect the Service with HTTPS, HttpOnly cookies, one-way hashing of identifiers and session tokens, a strict Content Security Policy, origin checks on every request that changes data, and rate limits. No system is perfectly secure, and we cannot guarantee absolute security.

## 11. Children

The Service is not intended for anyone under 18, and we do not knowingly collect information from children. If you believe a child has created an account, contact us and we will delete it.

## 12. Changes to this policy

We may update this policy. We will change the "Last updated" date above and, for material changes, give notice in the Service.

## 13. Contact

For privacy questions or requests, contact us on X at [@tryForgotn](https://x.com/tryForgotn).
