// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title ArcGuardPayments
/// @notice A secure payment-request escrow for USDC on Arc Testnet.
///         Senders lock USDC into a request when it is created. The
///         recipient must explicitly accept before funds move to them.
///         Senders can cancel while pending, and requests auto-expire.
/// @dev Funds are held by this contract (escrowed) from the moment a
///      request is created, which is what makes acceptance meaningful:
///      the money is already committed, so accepting is a real transfer,
///      not a second signature the sender could still block.
contract ArcGuardPayments is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Status {
        Pending,
        Accepted,
        Rejected,
        Cancelled,
        Expired
    }

    struct PaymentRequest {
        uint256 id;
        address sender;
        address recipient;
        uint256 amount;
        string note;
        uint256 createdAt;
        uint256 expiresAt;
        Status status;
    }

    /// @notice The ERC-20 token used for all payments (USDC on Arc Testnet).
    IERC20 public immutable usdc;

    uint256 private _nextId = 1;
    mapping(uint256 => PaymentRequest) private _requests;

    event PaymentRequestCreated(
        uint256 indexed id,
        address indexed sender,
        address indexed recipient,
        uint256 amount,
        string note,
        uint256 expiresAt
    );
    event PaymentAccepted(uint256 indexed id, address indexed recipient, uint256 amount);
    event PaymentRejected(uint256 indexed id, address indexed recipient);
    event PaymentCancelled(uint256 indexed id, address indexed sender);
    event PaymentCompleted(uint256 indexed id, address indexed sender, address indexed recipient, uint256 amount);
    event RequestExpired(uint256 indexed id);

    error InvalidRecipient();
    error InvalidAmount();
    error InvalidExpiry();
    error RequestNotFound();
    error NotRecipient();
    error NotSender();
    error RequestNotPending();
    error RequestHasExpired();
    error RequestNotYetExpired();

    constructor(address usdcToken) {
        require(usdcToken != address(0), "usdc token required");
        usdc = IERC20(usdcToken);
    }

    /// @notice Create a payment request and escrow `amount` USDC from the caller.
    /// @param recipient Address that must accept before funds are released.
    /// @param amount Amount of USDC (in token base units) to send.
    /// @param note Optional free-text memo, kept short to bound gas/storage cost.
    /// @param expiresInSeconds How long the request stays acceptable, e.g. 900 (15m), 3600 (1h), 86400 (24h).
    function createPaymentRequest(
        address recipient,
        uint256 amount,
        string calldata note,
        uint256 expiresInSeconds
    ) external nonReentrant returns (uint256 id) {
        if (recipient == address(0) || recipient == msg.sender) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();
        if (expiresInSeconds == 0 || expiresInSeconds > 30 days) revert InvalidExpiry();
        require(bytes(note).length <= 280, "note too long");

        id = _nextId++;
        uint256 expiresAt = block.timestamp + expiresInSeconds;

        _requests[id] = PaymentRequest({
            id: id,
            sender: msg.sender,
            recipient: recipient,
            amount: amount,
            note: note,
            createdAt: block.timestamp,
            expiresAt: expiresAt,
            status: Status.Pending
        });

        // Escrow funds now, so acceptance is a genuine settlement step.
        usdc.safeTransferFrom(msg.sender, address(this), amount);

        emit PaymentRequestCreated(id, msg.sender, recipient, amount, note, expiresAt);
    }

    /// @notice Recipient accepts a pending, unexpired request; escrowed USDC is released to them.
    function acceptPayment(uint256 id) external nonReentrant {
        PaymentRequest storage req = _get(id);
        if (msg.sender != req.recipient) revert NotRecipient();
        if (req.status != Status.Pending) revert RequestNotPending();
        if (block.timestamp > req.expiresAt) {
            req.status = Status.Expired;
            emit RequestExpired(id);
            revert RequestHasExpired();
        }

        req.status = Status.Accepted;
        usdc.safeTransfer(req.recipient, req.amount);

        emit PaymentAccepted(id, req.recipient, req.amount);
        emit PaymentCompleted(id, req.sender, req.recipient, req.amount);
    }

    /// @notice Recipient rejects a pending request; escrowed USDC is refunded to the sender.
    function rejectPayment(uint256 id) external nonReentrant {
        PaymentRequest storage req = _get(id);
        if (msg.sender != req.recipient) revert NotRecipient();
        if (req.status != Status.Pending) revert RequestNotPending();

        req.status = Status.Rejected;
        usdc.safeTransfer(req.sender, req.amount);

        emit PaymentRejected(id, req.recipient);
    }

    /// @notice Sender cancels their own pending request; escrowed USDC is refunded.
    function cancelPayment(uint256 id) external nonReentrant {
        PaymentRequest storage req = _get(id);
        if (msg.sender != req.sender) revert NotSender();
        if (req.status != Status.Pending) revert RequestNotPending();

        req.status = Status.Cancelled;
        usdc.safeTransfer(req.sender, req.amount);

        emit PaymentCancelled(id, req.sender);
    }

    /// @notice Anyone can trigger expiry bookkeeping once the deadline has passed,
    ///         refunding escrowed USDC back to the sender.
    function expireRequest(uint256 id) external nonReentrant {
        PaymentRequest storage req = _get(id);
        if (req.status != Status.Pending) revert RequestNotPending();
        if (block.timestamp <= req.expiresAt) revert RequestNotYetExpired();

        req.status = Status.Expired;
        usdc.safeTransfer(req.sender, req.amount);

        emit RequestExpired(id);
    }

    /// @notice Read a payment request by id.
    function getPaymentRequest(uint256 id) external view returns (PaymentRequest memory) {
        return _get(id);
    }

    /// @notice Total number of requests ever created (also the next id minus one).
    function totalRequests() external view returns (uint256) {
        return _nextId - 1;
    }

    function _get(uint256 id) private view returns (PaymentRequest storage req) {
        req = _requests[id];
        if (req.sender == address(0)) revert RequestNotFound();
    }
}
