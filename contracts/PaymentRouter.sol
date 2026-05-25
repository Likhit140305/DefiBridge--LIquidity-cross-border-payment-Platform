// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./LiquidityPool.sol";
import "./PoolRegistry.sol";

/**
 * @title PaymentRouter
 * @notice Dynamic N-hop cross-border payment router for DeFiBridge Global
 *
 * Payment flow:
 *   1. Sender approves this contract to spend tokens[0]
 *   2. Sender calls executeRoutedPayment(pools, tokens, amountIn, receiver, minOut, memo)
 *   3. Router deducts platform fee, then executes each AMM swap hop
 *   4. Final output is transferred to receiver
 *   5. PaymentExecuted event is emitted for transparency
 *
 * Security:
 *   - ReentrancyGuard on all state-modifying calls
 *   - Pool addresses verified against PoolRegistry
 *   - Slippage enforced via minAmountOut
 *   - Input validation on all parameters
 */
contract PaymentRouter is ReentrancyGuard, Ownable {

    PoolRegistry public immutable registry;

    uint256 public platformFeeBps = 30;  // 0.30% platform fee

    // ── Events ──────────────────────────────────────────────────────────────

    event PaymentExecuted(
        bytes32 indexed paymentId,
        address indexed sender,
        address indexed receiver,
        address tokenIn,
        address tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        uint256 platformFee,
        uint256 hops,
        string  memo,
        uint256 timestamp
    );

    event FeeWithdrawn(address indexed token, uint256 amount, address indexed to);

    // ── Constructor ──────────────────────────────────────────────────────────

    constructor(address _registry, address initialOwner) Ownable(initialOwner) {
        require(_registry != address(0), "Router: zero registry");
        registry = PoolRegistry(_registry);
    }

    // ── Core: Execute Payment ────────────────────────────────────────────────

    /**
     * @notice Execute an N-hop cross-border payment
     * @param pools       Ordered pool addresses for each hop
     * @param tokens      Token path — length must be pools.length + 1
     *                    e.g. [INRc, USDc, GBPc] for India→UK
     * @param amountIn    Amount of tokens[0] to send
     * @param receiver    Destination address
     * @param minAmountOut Minimum tokens[last] receiver must receive (slippage guard)
     * @param memo        Human-readable payment note stored on-chain
     */
    function executeRoutedPayment(
        address[] calldata pools,
        address[] calldata tokens,
        uint256 amountIn,
        address receiver,
        uint256 minAmountOut,
        string  calldata memo
    ) external nonReentrant returns (uint256 amountOut) {
        // ── Input validation ──
        require(pools.length > 0,                         "Router: empty route");
        require(tokens.length == pools.length + 1,        "Router: token path mismatch");
        require(amountIn > 0,                             "Router: zero amount");
        require(receiver != address(0),                   "Router: zero receiver");
        require(tokens[0] != tokens[tokens.length - 1],   "Router: same token");

        // ── Verify each pool against registry ──
        for (uint256 i = 0; i < pools.length; i++) {
            address expected = registry.getPool(tokens[i], tokens[i + 1]);
            require(expected != address(0),      "Router: no pool for pair");
            require(pools[i] == expected,        "Router: pool mismatch");
        }

        // ── Deduct platform fee (stays in router for owner withdrawal) ──
        uint256 platformFee  = (amountIn * platformFeeBps) / 10000;
        uint256 currentAmount = amountIn - platformFee;

        // ── Pull all input tokens from sender ──
        IERC20(tokens[0]).transferFrom(msg.sender, address(this), amountIn);

        // ── Execute hop-by-hop swaps ──
        for (uint256 i = 0; i < pools.length; i++) {
            LiquidityPool pool = LiquidityPool(pools[i]);

            bool aToB = tokens[i] == address(pool.tokenA());
            require(
                aToB || tokens[i] == address(pool.tokenB()),
                "Router: token not in pool"
            );
            require(pool.reserveA() > 0 && pool.reserveB() > 0, "Router: pool empty");

            // Approve pool to pull currentAmount of tokens[i]
            IERC20(tokens[i]).approve(pools[i], currentAmount);

            // Minimum for intermediate hops is 1 (final hop enforces minAmountOut)
            uint256 hopMinOut = (i == pools.length - 1) ? minAmountOut : 1;
            currentAmount = pool.swap(currentAmount, hopMinOut, aToB);
        }

        amountOut = currentAmount;
        require(amountOut >= minAmountOut, "Router: final slippage exceeded");

        // ── Transfer output to receiver ──
        IERC20(tokens[tokens.length - 1]).transfer(receiver, amountOut);

        // ── Emit audit event ──
        bytes32 paymentId = keccak256(
            abi.encodePacked(msg.sender, receiver, amountIn, block.timestamp, block.number)
        );

        emit PaymentExecuted(
            paymentId,
            msg.sender,
            receiver,
            tokens[0],
            tokens[tokens.length - 1],
            amountIn,
            amountOut,
            platformFee,
            pools.length,
            memo,
            block.timestamp
        );
    }

    // ── Core: Quote (view, no gas cost) ─────────────────────────────────────

    /**
     * @notice Simulate an N-hop payment and return full breakdown
     * @return intermediateAmounts Amount at each step [after fee, after hop1, ..., final]
     * @return finalAmountOut      Final output amount
     * @return exchangeRate        Effective rate: finalOut * 1e18 / amountIn
     * @return totalSlippageBps    Sum of per-hop slippage in basis points
     * @return platformFee         Platform fee deducted from amountIn
     */
    function quoteRoutedPayment(
        address[] calldata pools,
        address[] calldata tokens,
        uint256 amountIn
    ) external view returns (
        uint256[] memory intermediateAmounts,
        uint256 finalAmountOut,
        uint256 exchangeRate,
        uint256 totalSlippageBps,
        uint256 platformFee
    ) {
        require(pools.length > 0,                  "Router: empty route");
        require(tokens.length == pools.length + 1, "Router: token path mismatch");
        require(amountIn > 0,                      "Router: zero amount");

        platformFee = (amountIn * platformFeeBps) / 10000;
        uint256 currentAmount = amountIn - platformFee;

        intermediateAmounts = new uint256[](pools.length + 1);
        intermediateAmounts[0] = currentAmount;

        for (uint256 i = 0; i < pools.length; i++) {
            LiquidityPool pool = LiquidityPool(pools[i]);
            bool aToB = tokens[i] == address(pool.tokenA());

            (uint256 rIn, uint256 rOut) = aToB
                ? (pool.reserveA(), pool.reserveB())
                : (pool.reserveB(), pool.reserveA());

            (uint256 out, ) = pool.getAmountOut(currentAmount, rIn, rOut);
            uint256 slippage = pool.estimateSlippage(currentAmount, aToB);
            totalSlippageBps += slippage;

            currentAmount = out;
            intermediateAmounts[i + 1] = out;
        }

        finalAmountOut = currentAmount;
        exchangeRate   = amountIn > 0 ? (finalAmountOut * 1e18) / amountIn : 0;
    }

    // ── Admin ────────────────────────────────────────────────────────────────

    function setPlatformFee(uint256 bps) external onlyOwner {
        require(bps <= 200, "Router: max 2%");
        platformFeeBps = bps;
    }

    function withdrawFees(address token) external onlyOwner {
        uint256 bal = IERC20(token).balanceOf(address(this));
        require(bal > 0, "Router: no fees");
        IERC20(token).transfer(owner(), bal);
        emit FeeWithdrawn(token, bal, owner());
    }
}
