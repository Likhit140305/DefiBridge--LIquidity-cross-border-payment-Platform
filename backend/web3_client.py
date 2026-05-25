"""
DeFiBridge Global — Web3 Client
Wraps all contract interactions via Web3.py.
"""

from web3 import Web3
from web3.middleware import ExtraDataToPOAMiddleware
from config import RPC_URL, get_abi, get_tokens, get_pools, get_contracts, get_users, CHAIN_ID

_w3: Web3 = None

def get_w3() -> Web3:
    global _w3
    if _w3 is None:
        _w3 = Web3(Web3.HTTPProvider(RPC_URL))
        _w3.middleware_onion.inject(ExtraDataToPOAMiddleware, layer=0)
        if not _w3.is_connected():
            raise ConnectionError(
                f"Cannot connect to Hardhat node at {RPC_URL}.\n"
                "Run: npx hardhat node"
            )
    return _w3

# ── Contract helpers ──────────────────────────────────────────────────────────

def get_router():
    w3 = get_w3()
    addr = get_contracts()["PaymentRouter"]
    return w3.eth.contract(address=Web3.to_checksum_address(addr), abi=get_abi("PaymentRouter"))

def get_registry():
    w3 = get_w3()
    addr = get_contracts()["PoolRegistry"]
    return w3.eth.contract(address=Web3.to_checksum_address(addr), abi=get_abi("PoolRegistry"))

def get_token_contract(symbol: str):
    w3 = get_w3()
    addr = get_tokens()[symbol]
    return w3.eth.contract(address=Web3.to_checksum_address(addr), abi=get_abi("StablecoinToken"))

def get_pool_contract(symbol: str):
    w3 = get_w3()
    addr = get_pools()[symbol]
    return w3.eth.contract(address=Web3.to_checksum_address(addr), abi=get_abi("LiquidityPool"))

# ── Unit helpers ──────────────────────────────────────────────────────────────

DECIMALS = 18

def to_wei(amount: float) -> int:
    return int(amount * 10 ** DECIMALS)

def from_wei(amount: int) -> float:
    return amount / 10 ** DECIMALS

# ── Account management ────────────────────────────────────────────────────────

def get_account(index: int):
    """Return (address, private_key) for Hardhat test account at given index."""
    w3 = get_w3()
    # Hardhat default private keys (deterministic)
    HARDHAT_KEYS = [
        "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
        "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
        "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
        "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
        "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926b",
        "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba",
        "0x92db14e403b83dfe3df233f83dfa3a0d7096f21ca9b0d6d6b8d88b2b4ec1564",
        "0x4bbbf85ce3377467afe5d46f804f221813b2bb87f24d81f60f1fcdbf7cbf4356",
        "0xdbda1821b80551c9d65939329250132c444b8a9b7e8a27a11b7ab48e61a0c0",
        "0x2a871d0798f97d79848a013d4936a73bf4cc922c825d33c1cf7073dff6d409c6",
    ]
    account = w3.eth.account.from_key(HARDHAT_KEYS[index])
    return account

def send_tx(account, tx_func, **kwargs):
    """Build, sign, and send a transaction. Returns receipt."""
    w3 = get_w3()
    nonce = w3.eth.get_transaction_count(account.address)
    tx = tx_func.build_transaction({
        "from":     account.address,
        "nonce":    nonce,
        "gas":      3_000_000,
        "gasPrice": w3.eth.gas_price,
        "chainId":  CHAIN_ID,
        **kwargs,
    })
    signed = w3.eth.account.sign_transaction(tx, account.key)
    tx_hash = w3.eth.send_raw_transaction(signed.raw_transaction)
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=60)
    return receipt

# ── Balance helpers ───────────────────────────────────────────────────────────

def get_balance(token_symbol: str, address: str) -> float:
    contract = get_token_contract(token_symbol)
    raw = contract.functions.balanceOf(Web3.to_checksum_address(address)).call()
    return from_wei(raw)

def get_all_balances(address: str) -> dict:
    tokens = get_tokens()
    result = {}
    for symbol in tokens:
        result[symbol] = get_balance(symbol, address)
    return result

# ── Pool state ────────────────────────────────────────────────────────────────

def get_pool_state(symbol: str) -> dict:
    pool = get_pool_contract(symbol)
    reserve_a = from_wei(pool.functions.reserveA().call())
    reserve_b = from_wei(pool.functions.reserveB().call())
    spot = pool.functions.getSpotPrice().call() / 1e18 if reserve_a > 0 and reserve_b > 0 else 0
    return {
        "pair": f"{symbol}/USDc",
        "pool_address": get_pools()[symbol],
        "token_a": symbol,
        "token_b": "USDc",
        "reserve_a": reserve_a,
        "reserve_b": reserve_b,
        "spot_price": spot,
        "total_liquidity_usd": reserve_b * 2,
    }
