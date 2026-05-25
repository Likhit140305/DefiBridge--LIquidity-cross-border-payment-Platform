// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title StablecoinToken
 * @notice Mock fiat stablecoin for DeFiBridge Global
 * @dev Deploy 9 instances: INRc, USDc, EURc, GBPc, CHFc, AUDc, NZDc, SGDc, MYRc
 */
contract StablecoinToken is ERC20, Ownable {
    uint8 private _tokenDecimals;
    string public currencyCode;

    event TokensMinted(address indexed to, uint256 amount, string currency);
    event TokensBurned(address indexed from, uint256 amount, string currency);

    constructor(
        string memory name,
        string memory symbol,
















        
        string memory _currencyCode,
        uint8 decimals_,
        address initialOwner
    ) ERC20(name, symbol) Ownable(initialOwner) {
        _tokenDecimals = decimals_;
        currencyCode = _currencyCode;
    }

    function decimals() public view override returns (uint8) {
        return _tokenDecimals;
    }

    /// @notice Mint tokens to an address (owner only)
    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "Token: zero address");
        require(amount > 0, "Token: zero amount");
        _mint(to, amount);
        emit TokensMinted(to, amount, currencyCode);
    }

    /// @notice Burn tokens from an address (owner only)
    function burn(address from, uint256 amount) external onlyOwner {
        require(amount > 0, "Token: zero amount");
        _burn(from, amount);
        emit TokensBurned(from, amount, currencyCode);
    }

    /// @notice Burn tokens using allowance (for DeFi integrations)
    function burnFrom(address from, uint256 amount) external {
        uint256 currentAllowance = allowance(from, msg.sender);
        require(currentAllowance >= amount, "Token: burn exceeds allowance");
        _approve(from, msg.sender, currentAllowance - amount);
        _burn(from, amount);
        emit TokensBurned(from, amount, currencyCode);
    }

    /// @notice Self-burn (user burns own tokens)
    function burnSelf(uint256 amount) external {
        require(amount > 0, "Token: zero amount");
        _burn(msg.sender, amount);
        emit TokensBurned(msg.sender, amount, currencyCode);
    }
}
