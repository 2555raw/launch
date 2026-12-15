// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @title Rodra Quantum Vault
/// @notice Accounts whose funds move only with a hash-based (Lamport) one-time signature over keccak256.
///         Security rests on the preimage resistance of keccak256, which a quantum computer weakens only
///         quadratically (Grover), unlike ECDSA, which Shor's algorithm breaks outright. The wallet that
///         submits a withdrawal only pays gas: it cannot move anything without the account's signature.
///
///         A key signs exactly one message. Each withdrawal names the hash of the next public key, and the
///         account moves to it, so a key is never used twice on chain.
///
///         Public key: keccak256 of the 512 hashes h[i][b] = keccak256(s[i][b]) laid out as
///         h[0][0], h[0][1], h[1][0], h[1][1], … h[255][1]. To sign a 256-bit message m, reveal
///         s[i][bit i of m] for every i (bit 0 is the most significant), and pass the other hash
///         h[i][1 - bit] so the contract can rebuild the key.
/// @dev Unaudited. Balances are kept per account and per token; the vault holds them all, so it only ever
///      sends what an account owns. Tokens that charge a fee on transfer are credited with what arrived.
contract RodraQuantumVault {
    struct Account {
        bytes32 pkHash; // current one-time public key
        uint64 nonce; // withdrawals made so far
    }

    bytes32 public constant DOMAIN = keccak256('RODRA_QUANTUM_VAULT_V1');
    address public constant NATIVE = address(0);

    mapping(bytes32 => Account) public accounts;
    mapping(bytes32 => mapping(address => uint256)) public balanceOf;
    uint256 private locked = 1;

    event Opened(bytes32 indexed id, bytes32 pkHash);
    event Deposited(bytes32 indexed id, address indexed token, address indexed from, uint256 amount);
    event Withdrawn(bytes32 indexed id, address indexed token, address indexed to, uint256 amount, uint64 nonce, bytes32 nextPkHash);

    error Exists();
    error NoAccount();
    error BadKey();
    error BadSignature();
    error Insufficient();
    error TransferFailed();
    error Reentrancy();

    modifier nonReentrant() {
        if (locked != 1) revert Reentrancy();
        locked = 2;
        _;
        locked = 1;
    }

    /// @notice Open an account. Its id is its first public key hash.
    function open(bytes32 pkHash) external returns (bytes32 id) {
        if (pkHash == bytes32(0)) revert BadKey();
        id = pkHash;
        if (accounts[id].pkHash != bytes32(0)) revert Exists();
        accounts[id] = Account(pkHash, 0);
        emit Opened(id, pkHash);
    }

    /// @notice Add BNB to an account. Anyone may deposit to any account.
    function depositNative(bytes32 id) external payable nonReentrant {
        if (accounts[id].pkHash == bytes32(0)) revert NoAccount();
        balanceOf[id][NATIVE] += msg.value;
        emit Deposited(id, NATIVE, msg.sender, msg.value);
    }

    /// @notice Add a token to an account (approve this vault first). Credits what actually arrived.
    function deposit(bytes32 id, address token, uint256 amount) external nonReentrant {
        if (accounts[id].pkHash == bytes32(0)) revert NoAccount();
        if (token == NATIVE || token.code.length == 0) revert TransferFailed();
        uint256 before = _bal(token);
        _call(token, abi.encodeWithSelector(0x23b872dd, msg.sender, address(this), amount)); // transferFrom
        uint256 got = _bal(token) - before;
        balanceOf[id][token] += got;
        emit Deposited(id, token, msg.sender, got);
    }

    /// @notice The message a withdrawal signs.
    function message(bytes32 id, uint64 nonce, address token, address to, uint256 amount, bytes32 nextPkHash) public view returns (bytes32) {
        return keccak256(abi.encode(DOMAIN, block.chainid, address(this), id, nonce, token, to, amount, nextPkHash));
    }

    /// @notice Move `amount` of `token` (address(0) for BNB) from account `id` to `to`, authorised by a
    ///         Lamport signature from the account's current key, and rotate to `nextPkHash`.
    function withdraw(
        bytes32 id,
        address token,
        address to,
        uint256 amount,
        bytes32 nextPkHash,
        bytes32[256] calldata reveal,
        bytes32[256] calldata other
    ) external nonReentrant {
        Account storage a = accounts[id];
        if (a.pkHash == bytes32(0)) revert NoAccount();
        if (nextPkHash == bytes32(0) || nextPkHash == a.pkHash) revert BadKey();
        uint64 nonce = a.nonce;
        bytes32 m = message(id, nonce, token, to, amount, nextPkHash);
        if (_publicKey(m, reveal, other) != a.pkHash) revert BadSignature();
        uint256 bal = balanceOf[id][token];
        if (bal < amount) revert Insufficient();

        // Effects before the transfer.
        balanceOf[id][token] = bal - amount;
        a.pkHash = nextPkHash;
        a.nonce = nonce + 1;
        emit Withdrawn(id, token, to, amount, nonce, nextPkHash);

        if (token == NATIVE) {
            (bool ok, ) = to.call{value: amount}('');
            if (!ok) revert TransferFailed();
        } else {
            _call(token, abi.encodeWithSelector(0xa9059cbb, to, amount)); // transfer
        }
    }

    /// @dev Rebuild the public key hash from a signature: for bit i of m, the revealed secret is hashed into
    ///      slot [i][bit] and the given hash fills slot [i][1 - bit].
    function _publicKey(bytes32 m, bytes32[256] calldata reveal, bytes32[256] calldata other) internal pure returns (bytes32 pk) {
        bytes memory buf = new bytes(16384);
        uint256 bits = uint256(m);
        for (uint256 i = 0; i < 256; ++i) {
            bytes32 h = keccak256(abi.encodePacked(reveal[i]));
            bytes32 o = other[i];
            bool one = (bits >> (255 - i)) & 1 == 1;
            bytes32 lo = one ? o : h;
            bytes32 hi = one ? h : o;
            assembly {
                let p := add(add(buf, 32), mul(i, 64))
                mstore(p, lo)
                mstore(add(p, 32), hi)
            }
        }
        pk = keccak256(buf);
    }

    function _bal(address token) internal view returns (uint256 b) {
        (bool ok, bytes memory r) = token.staticcall(abi.encodeWithSelector(0x70a08231, address(this)));
        if (!ok || r.length < 32) revert TransferFailed();
        b = abi.decode(r, (uint256));
    }

    function _call(address token, bytes memory data) internal {
        (bool ok, bytes memory r) = token.call(data);
        if (!ok || (r.length != 0 && !abi.decode(r, (bool)))) revert TransferFailed();
    }

    /// @notice Total of a token the vault holds for all accounts is never below the sum of balances; BNB
    ///         sent here without depositNative is not credited to anyone.
    receive() external payable {
        revert();
    }
}
