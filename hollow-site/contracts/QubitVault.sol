// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title QubitVault
/// @notice Holds BNB and BEP-20 tokens. Funds leave only with a Winternitz one-time
///         signature (keccak256, w = 16, 67 chains). It relies on a hash function alone,
///         so a quantum computer that breaks ECDSA cannot move these funds.
///         Every withdrawal uses the current key once and commits to the next one.
///         No owner, no admin, no upgrade. Anyone may send the transaction; only the
///         signature authorises it.
contract QubitVault {
    uint256 private constant CHAINS = 67; // 64 message digits + 3 checksum digits

    bytes32 public immutable salt;  // public random value, separates this vault's hashes
    bytes32 public pk;              // keccak256 of the 67 chain ends of the current key
    uint256 public nonce;           // index of the current key

    event Withdraw(uint256 indexed nonce, address indexed asset, address indexed to, uint256 amount, bool sent, bytes32 nextPk);

    constructor(bytes32 salt_, bytes32 pk_) payable {
        require(pk_ != bytes32(0), "empty key");
        salt = salt_;
        pk = pk_;
    }

    receive() external payable {}

    /// @notice The 32-byte message a withdrawal must sign.
    function digest(address asset, address to, uint256 amount, bytes32 nextPk) public view returns (bytes32) {
        return keccak256(abi.encode("QubitVault.withdraw.v1", block.chainid, address(this), nonce, asset, to, amount, nextPk));
    }

    /// @param asset address(0) for BNB, else a BEP-20 token
    /// @param sig   67 chain values of the current key
    /// A valid signature always uses up the key, even if the transfer fails, so a key
    /// is never asked to sign a second message.
    function withdraw(address asset, address to, uint256 amount, bytes32 nextPk, bytes32[67] calldata sig) external {
        require(to != address(0) && nextPk != bytes32(0), "bad args");
        uint256 n = nonce;
        require(publicKeyFrom(digest(asset, to, amount, nextPk), n, sig) == pk, "bad signature");
        pk = nextPk;
        nonce = n + 1;
        bool sent;
        if (asset == address(0)) {
            (sent, ) = to.call{value: amount}("");
        } else if (asset.code.length > 0) {
            (bool ok, bytes memory r) = asset.call(abi.encodeWithSelector(0xa9059cbb, to, amount));
            sent = ok && (r.length == 0 || (r.length >= 32 && abi.decode(r, (bool))));
        }
        emit Withdraw(n, asset, to, amount, sent, nextPk);
    }

    /// @notice Rebuilds the public key a signature points to.
    function publicKeyFrom(bytes32 m, uint256 n, bytes32[67] calldata sig) public view returns (bytes32) {
        bytes32[CHAINS] memory ends;
        uint256 csum;
        bytes32 s = salt;
        for (uint256 i; i < CHAINS; ++i) {
            uint256 d;
            if (i < 64) { d = (uint256(m) >> (252 - 4 * i)) & 15; csum += 15 - d; }
            else d = (csum >> (4 * (66 - i))) & 15;
            bytes32 v = sig[i];
            for (uint256 j = d; j < 15; ++j) v = keccak256(abi.encodePacked(s, n, uint8(i), uint8(j), v));
            ends[i] = v;
        }
        return keccak256(abi.encodePacked(ends));
    }
}
