import "server-only";
import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

/**
 * Passphrase accounts: 12 random words (128 bits of entropy) generated on
 * the server. The phrase IS the account: no email, no name. We store an HMAC
 * of it (for lookup) and a scrypt verifier, never the phrase itself.
 * It uses the BIP-39 word list for readability only; it is not, and must not
 * be used as, a crypto wallet seed.
 */
export function newPassphrase() {
  return generateMnemonic(wordlist, 128);
}

export function normalizePassphrase(input: string) {
  return input.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, " ").trim().split(/\s+/).join(" ");
}

export function isValidPassphrase(p: string) {
  return p.split(" ").length === 12 && validateMnemonic(p, wordlist);
}
