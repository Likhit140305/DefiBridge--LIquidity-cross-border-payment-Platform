// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title LiquidityPool
 * @notice AMM pool implementing the constant product formula: x * y = k
 * @dev LP tokens represent proportional ownership of the pool
 *
 * Exchange rate derivation:
 *   Given reserves X and Y, to swap dx of token A:
 *   (X + dx) * (Y - dy) = k  =>  dy = (Y * dx_net) / (X + dx_net)
 *   A 0.3% fee is applied: dx_net = dx * 997 / 1000
 */
contract LiquidityPool is ERC20, ReentrancyGuard {
    IERC20 public immutable tokenA;
    IERC20 public immutable tokenB;

    uint256 public reserveA;
    uint256 public reserveB;

    uint256 private constant FEE_NUMERATOR   = 997;   // 0.3% fee
    uint256 private constant FEE_DENOMINATOR = 1000;
    uint256 private constant MINIMUM_LIQUIDITY = 1000;

    /// @notice Fee percentage in basis points (30 = 0.30%)
    uint256 public constant feePercent = 30;

    // ── Events ──────────────────────────────────────────────────────────────

    event LiquidityAdded(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpTokensMinted
    );

    event LiquidityRemoved(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 lpTokensBurned
    );

    event SwapExecuted(
        address indexed trader,
        address indexed tokenIn,
        uint256 amountIn,
        uint256 amountOut,
        uint256 fee,
        uint256 newReserveA,
        uint256 newReserveB
    );

    // ── Constructor ──────────────────────────────────────────────────────────

    constructor(
        address _tokenA,
        address _tokenB,
        string memory lpName,
        string memory lpSymbol
    ) ERC20(lpName, lpSymbol) {
        require(_tokenA != address(0) && _tokenB != address(0), "Pool: zero address");
        require(_tokenA != _tokenB, "Pool: identical tokens");
        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
    }

    // ── AMM Core: constant product formula ──────────────────────────────────

    /**
     * @notice Calculate output amount for a given input using x*y=k
     * @param amountIn   Amount of input token
     * @param reserveIn  Current reserve of input token
     * @param reserveOut Current reserve of output token
     * @return amountOut Tokens received after fee
     * @return fee       Fee deducted (in input token units)
     */
    function getAmountOut(
        uint256 amountIn,
        uint256 reserveIn,
        uint256 reserveOut
    ) public pure returns (uint256 amountOut, uint256 fee) {
        require(amountIn > 0, "Pool: zero input");
        require(reserveIn > 0 && reserveOut > 0, "Pool: empty reserves");

        fee = amountIn - (amountIn * FEE_NUMERATOR / FEE_DENOMINATOR);
        uint256 amountInWithFee = amountIn * FEE_NUMERATOR;
        amountOut = (reserveOut * amountInWithFee) /
                    (reserveIn * FEE_DENOMINATOR + amountInWithFee);
    }

    /**
     * @notice Quote: same as getAmountOut but named for spec compliance
     */
    function quote(
        uint256 amountIn,
        bool aToB
    ) external view returns (uint256 amountOut, uint256 fee) {
        (uint256 rIn, uint256 rOut) = aToB
            ? (reserveA, reserveB)
            : (reserveB, reserveA);
        return getAmountOut(amountIn, rIn, rOut);
    }

    /**
     * @notice Current spot exchange rate (tokenB per tokenA), scaled 1e18
     */
    function getSpotPrice() external view returns (uint256) {
        require(reserveA > 0 && reserveB > 0, "Pool: no liquidity");
        return (reserveB * 1e18) / reserveA;
    }

    /**
     * @notice Estimate slippage % for a given trade size (bps, 10000 = 100%)
     */
    function estimateSlippage(
        uint256 amountIn,
        bool aToB
    ) external view returns (uint256 slippageBps) {
        (uint256 rIn, uint256 rOut) = aToB
            ? (reserveA, reserveB)
            : (reserveB, reserveA);
        if (rIn == 0 || rOut == 0) return 0;
        uint256 spotOut = (amountIn * rOut) / rIn;
        (uint256 actualOut, ) = getAmountOut(amountIn, rIn, rOut);
        if (spotOut == 0) return 0;
        slippageBps = spotOut > actualOut
            ? ((spotOut - actualOut) * 10000) / spotOut
            : 0;
    }

    // ── Liquidity Management ─────────────────────────────────────────────────

    /**
     * @notice Add liquidity and receive LP tokens
     */
    function addLiquidity(
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin
    ) external nonReentrant returns (uint256 amountA, uint256 amountB, uint256 lpTokens) {
        (amountA, amountB) = _calculateOptimalAmounts(
            amountADesired, amountBDesired, amountAMin, amountBMin
        );

        tokenA.transferFrom(msg.sender, address(this), amountA);
        tokenB.transferFrom(msg.sender, address(this), amountB);

        uint256 totalSupply_ = totalSupply();
        if (totalSupply_ == 0) {
            lpTokens = _sqrt(amountA * amountB) - MINIMUM_LIQUIDITY;
            _mint(address(0xdead), MINIMUM_LIQUIDITY);
        } else {
            uint256 lpFromA = (amountA * totalSupply_) / reserveA;
            uint256 lpFromB = (amountB * totalSupply_) / reserveB;
            lpTokens = lpFromA < lpFromB ? lpFromA : lpFromB;
        }
        require(lpTokens > 0, "Pool: insufficient LP tokens");

        reserveA += amountA;
        reserveB += amountB;
        _mint(msg.sender, lpTokens);

        emit LiquidityAdded(msg.sender, amountA, amountB, lpTokens);
    }

    /**
     * @notice Remove liquidity by burning LP tokens
     */
    function removeLiquidity(
        uint256 lpTokens,
        uint256 amountAMin,
        uint256 amountBMin
    ) external nonReentrant returns (uint256 amountA, uint256 amountB) {
        require(lpTokens > 0, "Pool: zero LP tokens");

        uint256 totalSupply_ = totalSupply();
        amountA = (lpTokens * reserveA) / totalSupply_;
        amountB = (lpTokens * reserveB) / totalSupply_;

        require(amountA >= amountAMin, "Pool: insufficient A");
        require(amountB >= amountBMin, "Pool: insufficient B");

        _burn(msg.sender, lpTokens);
        reserveA -= amountA;
        reserveB -= amountB;

        tokenA.transfer(msg.sender, amountA);
        tokenB.transfer(msg.sender, amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, lpTokens);
    }

    // ── Swap ─────────────────────────────────────────────────────────────────

    /**
     * @notice Swap with slippage protection
     * @param amountIn     Exact input amount
     * @param amountOutMin Minimum acceptable output
     * @param aToB         Direction: true = A→B, false = B→A
     */
    function swap(
        uint256 amountIn,
        uint256 amountOutMin,
        bool aToB
    ) external nonReentrant returns (uint256 amountOut) {
        require(amountIn > 0, "Pool: zero input");
        (uint256 rIn, uint256 rOut) = aToB
            ? (reserveA, reserveB)
            : (reserveB, reserveA);

        uint256 fee;
        (amountOut, fee) = getAmountOut(amountIn, rIn, rOut);
        require(amountOut >= amountOutMin, "Pool: slippage exceeded");
        require(amountOut > 0, "Pool: zero output");

        if (aToB) {
            tokenA.transferFrom(msg.sender, address(this), amountIn);
            tokenB.transfer(msg.sender, amountOut);
            reserveA += amountIn;
            reserveB -= amountOut;
        } else {
            tokenB.transferFrom(msg.sender, address(this), amountIn);
            tokenA.transfer(msg.sender, amountOut);
            reserveB += amountIn;
            reserveA -= amountOut;
        }

        emit SwapExecuted(
            msg.sender,
            aToB ? address(tokenA) : address(tokenB),
            amountIn, amountOut, fee,
            reserveA, reserveB
        );
    }

    // ── Internal Helpers ─────────────────────────────────────────────────────

    function _calculateOptimalAmounts(
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin
    ) internal view returns (uint256 amountA, uint256 amountB) {
        if (reserveA == 0 && reserveB == 0) {
            return (amountADesired, amountBDesired);
        }
        uint256 optimalB = (amountADesired * reserveB) / reserveA;
        if (optimalB <= amountBDesired) {
            require(optimalB >= amountBMin, "Pool: B amount too low");
            return (amountADesired, optimalB);
        }
        uint256 optimalA = (amountBDesired * reserveA) / reserveB;
        require(optimalA <= amountADesired, "Pool: A exceeds desired");
        require(optimalA >= amountAMin, "Pool: A amount too low");
        return (optimalA, amountBDesired);
    }

    function _sqrt(uint256 y) internal pure returns (uint256 z) {
        if (y > 3) {
            z = y;
            uint256 x = y / 2 + 1;
            while (x < z) { z = x; x = (y / x + x) / 2; }
        } else if (y != 0) {
            z = 1;
        }
    }
}
