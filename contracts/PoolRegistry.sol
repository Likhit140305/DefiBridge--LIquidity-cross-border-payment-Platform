// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./LiquidityPool.sol";

/**
 * @title PoolRegistry
 * @notice Canonical token pair → pool mapping for DeFiBridge Global
 */
contract PoolRegistry is Ownable {
    mapping(bytes32 => address) private _pools;
    address[] public allPools;

    event PoolRegistered(address indexed pool, address indexed tokenA, address indexed tokenB, string pairName);

    constructor(address initialOwner) Ownable(initialOwner) {}

    function registerPool(
        address tokenA, address tokenB, address pool, string calldata pairName
    ) external onlyOwner {
        require(tokenA != address(0) && tokenB != address(0) && pool != address(0), "Registry: zero address");
        require(tokenA != tokenB, "Registry: identical tokens");
        bytes32 key = _key(tokenA, tokenB);
        require(_pools[key] == address(0), "Registry: already registered");
        _pools[key] = pool;
        allPools.push(pool);
        emit PoolRegistered(pool, tokenA, tokenB, pairName);
    }

    function getPool(address tokenA, address tokenB) external view returns (address) {
        return _pools[_key(tokenA, tokenB)];
    }

    function validateRoute(address[] calldata tokens)
        external view returns (bool valid, address[] memory pools)
    {
        require(tokens.length >= 2, "Registry: route too short");
        uint256 hops = tokens.length - 1;
        pools = new address[](hops);
        valid = true;
        for (uint256 i = 0; i < hops; i++) {
            address pool = _pools[_key(tokens[i], tokens[i + 1])];
            if (pool == address(0)) valid = false;
            pools[i] = pool;
        }
    }

    function getAllPoolStates() external view returns (
        address[] memory poolAddrs,
        address[] memory tokensA,
        address[] memory tokensB,
        uint256[] memory reservesA,
        uint256[] memory reservesB
    ) {
        uint256 n = allPools.length;
        poolAddrs = allPools;
        tokensA = new address[](n);
        tokensB = new address[](n);
        reservesA = new uint256[](n);
        reservesB = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            LiquidityPool p = LiquidityPool(allPools[i]);
            tokensA[i] = address(p.tokenA());
            tokensB[i] = address(p.tokenB());
            reservesA[i] = p.reserveA();
            reservesB[i] = p.reserveB();
        }
    }

    function allPoolsLength() external view returns (uint256) { return allPools.length; }

    function _key(address a, address b) internal pure returns (bytes32) {
        return a < b ? keccak256(abi.encodePacked(a, b)) : keccak256(abi.encodePacked(b, a));
    }
}
