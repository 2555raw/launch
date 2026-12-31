/* QubitVault signatures: Winternitz one-time keys (keccak256, w = 16, 67 chains).
   Secret chain start i of key n: keccak256(seed ‖ n ‖ i). Each chain step j:
   keccak256(salt ‖ n ‖ i ‖ j ‖ value), 15 steps to the public end. Matches QubitVault.sol. */
(function (root) {
  function make(ethers) {
    const { solidityPackedKeccak256: pk, keccak256, concat, AbiCoder } = ethers;
    const CH = 67;
    const step = (salt, n, i, j, v) => pk(['bytes32', 'uint256', 'uint8', 'uint8', 'bytes32'], [salt, n, i, j, v]);
    const start = (seed, n, i) => pk(['bytes32', 'uint256', 'uint8'], [seed, n, i]);
    function digits(m) {
      const h = BigInt(m), d = []; let cs = 0;
      for (let i = 0; i < 64; i++) { const x = Number((h >> BigInt(252 - 4 * i)) & 15n); d.push(x); cs += 15 - x; }
      d.push((cs >> 8) & 15, (cs >> 4) & 15, cs & 15);
      return d;
    }
    function chain(salt, n, i, v, from, to) { for (let j = from; j < to; j++) v = step(salt, n, i, j, v); return v; }
    function publicKey(seed, salt, n) {
      const ends = []; for (let i = 0; i < CH; i++) ends.push(chain(salt, n, i, start(seed, n, i), 0, 15));
      return keccak256(concat(ends));
    }
    function sign(seed, salt, n, m) {
      const d = digits(m); return d.map((x, i) => chain(salt, n, i, start(seed, n, i), 0, x));
    }
    function recover(salt, n, m, sig) {
      const d = digits(m); return keccak256(concat(sig.map((v, i) => chain(salt, n, i, v, d[i], 15))));
    }
    function digest(chainId, vault, n, asset, to, amount, nextPk) {
      return keccak256(AbiCoder.defaultAbiCoder().encode(['string', 'uint256', 'address', 'uint256', 'address', 'address', 'uint256', 'bytes32'],
        ['QubitVault.withdraw.v1', chainId, vault, n, asset, to, amount, nextPk]));
    }
    return { publicKey, sign, recover, digest, digits };
  }
  if (typeof module !== 'undefined') module.exports = make; else root.QubitWOTS = make(root.ethers);
})(this);
