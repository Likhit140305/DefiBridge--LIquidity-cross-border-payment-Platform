"""
DeFiBridge Global — Backend Configuration
Loads deployed-addresses.json and defines country/user maps.
"""

import json, os
from pathlib import Path

# ── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR     = Path(__file__).resolve().parent.parent
ADDRESSES_FILE = BASE_DIR / "deployed-addresses.json"
ARTIFACTS_DIR  = BASE_DIR / "artifacts" / "contracts"

RPC_URL   = os.getenv("HARDHAT_RPC", "http://127.0.0.1:8545")
CHAIN_ID  = 31337

# ── Country / Currency Map ────────────────────────────────────────────────────
COUNTRY_MAP = {
    "India":        {"currency": "INR", "token": "INRc", "flag": "🇮🇳", "account_index": 1},
    "USA":          {"currency": "USD", "token": "USDc", "flag": "🇺🇸", "account_index": 2},
    "UK":           {"currency": "GBP", "token": "GBPc", "flag": "🇬🇧", "account_index": 3},
    "Germany":      {"currency": "EUR", "token": "EURc", "flag": "🇩🇪", "account_index": 4},
    "Switzerland":  {"currency": "CHF", "token": "CHFc", "flag": "🇨🇭", "account_index": 5},
    "Australia":    {"currency": "AUD", "token": "AUDc", "flag": "🇦🇺", "account_index": 6},
    "New Zealand":  {"currency": "NZD", "token": "NZDc", "flag": "🇳🇿", "account_index": 7},
    "Singapore":    {"currency": "SGD", "token": "SGDc", "flag": "🇸🇬", "account_index": 8},
    "Malaysia":     {"currency": "MYR", "token": "MYRc", "flag": "🇲🇾", "account_index": 9},
}

# ── Demo Users ────────────────────────────────────────────────────────────────
DEMO_USERS_STATIC = [
    {"id": "user_india",       "name": "Arjun Kumar",   "country": "India",       "avatar": "👨‍💼"},
    {"id": "user_usa",         "name": "John Smith",    "country": "USA",         "avatar": "👨‍💻"},
    {"id": "user_uk",          "name": "Emma Williams", "country": "UK",          "avatar": "👩‍💼"},
    {"id": "user_germany",     "name": "Hans Mueller",  "country": "Germany",     "avatar": "👨‍🔬"},
    {"id": "user_switzerland", "name": "Sophie Blanc",  "country": "Switzerland", "avatar": "👩‍🎨"},
    {"id": "user_australia",   "name": "Liam Johnson",  "country": "Australia",   "avatar": "🧑‍🌾"},
    {"id": "user_newzealand",  "name": "Olivia Brown",  "country": "New Zealand", "avatar": "👩‍🌾"},
    {"id": "user_singapore",   "name": "Wei Chen",      "country": "Singapore",   "avatar": "👨‍🏫"},
    {"id": "user_malaysia",    "name": "Ahmad Razak",   "country": "Malaysia",    "avatar": "👨‍⚕️"},
]

# ── Routing Table (all through USD hub) ──────────────────────────────────────
# Maps (sourceToken, destToken) → ordered pool list + token path
USD_TOKEN = "USDc"

def get_route(src_token: str, dst_token: str, tokens: dict, pools: dict):
    """Return (pool_addresses[], token_addresses[]) for a cross-border payment."""
    if src_token == dst_token:
        raise ValueError("Same token — no route needed")

    if src_token == USD_TOKEN:
        # USD → foreign
        pool_addr  = pools[dst_token]
        token_path = [tokens[src_token], tokens[dst_token]]
        pool_path  = [pool_addr]
    elif dst_token == USD_TOKEN:
        # foreign → USD
        pool_addr  = pools[src_token]
        token_path = [tokens[src_token], tokens[dst_token]]
        pool_path  = [pool_addr]
    else:
        # foreign → USD → foreign (2-hop via USD hub)
        pool1 = pools[src_token]
        pool2 = pools[dst_token]
        token_path = [tokens[src_token], tokens[USD_TOKEN], tokens[dst_token]]
        pool_path  = [pool1, pool2]

    return pool_path, token_path

# ── Load deployed addresses ───────────────────────────────────────────────────
_deployment = None

def load_deployment():
    global _deployment
    if _deployment is None:
        if not ADDRESSES_FILE.exists():
            raise FileNotFoundError(
                f"deployed-addresses.json not found at {ADDRESSES_FILE}. "
                "Run: npx hardhat run scripts/deploy.js --network localhost"
            )
        with open(ADDRESSES_FILE) as f:
            _deployment = json.load(f)
    return _deployment

def get_tokens() -> dict:
    return load_deployment()["tokens"]

def get_pools() -> dict:
    return load_deployment()["pools"]

def get_contracts() -> dict:
    return load_deployment()["contracts"]

def get_users() -> dict:
    return load_deployment()["users"]

# ── Load ABI from Hardhat artifacts ──────────────────────────────────────────
_abi_cache = {}

def get_abi(contract_name: str) -> list:
    if contract_name in _abi_cache:
        return _abi_cache[contract_name]
    artifact_path = ARTIFACTS_DIR / f"{contract_name}.sol" / f"{contract_name}.json"
    if not artifact_path.exists():
        raise FileNotFoundError(f"ABI not found: {artifact_path}. Run: npx hardhat compile")
    with open(artifact_path) as f:
        _abi_cache[contract_name] = json.load(f)["abi"]
    return _abi_cache[contract_name]
