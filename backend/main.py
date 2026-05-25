"""
DeFiBridge Global — FastAPI Backend
Endpoints + WebSocket live feed
"""

import asyncio, json, time
from datetime import datetime
from typing import List, Set
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from web3 import Web3
from web3.exceptions import BadFunctionCallOutput
from sqlalchemy.orm import Session
from sqlalchemy import func

from config import (
    COUNTRY_MAP, DEMO_USERS_STATIC,
    get_tokens, get_pools, get_contracts, get_users, get_route
)
from models import (
    MintRequest, QuoteRequest, ExecutePaymentRequest,
    QuoteResponse, PaymentResponse, PoolStatus,
    WalletBalance, UserInfo, TxVerification, HopInfo,
    RegisterRequest, LoginRequest, AuthResponse, AuthUser, AdminAnalytics
)
from web3_client import (
    get_w3, get_router, get_registry, get_token_contract, get_pool_contract,
    get_account, send_tx, get_balance, get_all_balances, get_pool_state,
    to_wei, from_wei, get_abi
)
from database import (
    create_tables, get_db, User, Transaction, Notification,
    PoolSnapshot, AuditLog
)
from auth import get_password_hash, verify_password, create_access_token, get_current_user, require_admin

# ── WebSocket connection manager ─────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket):
        self.active.discard(ws)

    async def broadcast(self, message: dict):
        dead = set()
        for ws in self.active:
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        self.active -= dead

manager = ConnectionManager()

def _country_meta(country: str):
    if country not in COUNTRY_MAP:
        raise HTTPException(400, f"Unknown country: {country}")
    return COUNTRY_MAP[country]

def _auth_user(user: User) -> AuthUser:
    cm = _country_meta(user.country)
    return AuthUser(
        id=user.id,
        name=user.name,
        email=user.email,
        country=user.country,
        flag=cm["flag"],
        currency=cm["currency"],
        token=cm["token"],
        wallet_address=user.wallet_address,
        role=user.role,
        avatar=user.avatar,
    )

def seed_database():
    create_tables()
    db = next(get_db())
    try:
        if db.query(User).count() > 0:
            return
        deployment_users = {}
        try:
            deployment_users = get_users()
        except Exception:
            deployment_users = {}
        demo = [
            ("admin", "Platform Admin", "admin@defibridge.local", "Admin@123", "USA", "admin", 0, "🛡️"),
            ("user_india", "Arjun Mehta", "arjun@defibridge.local", "Password@123", "India", "sender", 1, "👨‍💼"),
            ("user_uk", "Emma Smith", "emma@defibridge.local", "Password@123", "UK", "receiver", 3, "👩‍💼"),
            ("user_germany", "Lucas Weber", "lucas@defibridge.local", "Password@123", "Germany", "receiver", 4, "👨‍🔬"),
            ("user_singapore", "Aisha Tan", "aisha@defibridge.local", "Password@123", "Singapore", "sender", 8, "👩‍💻"),
            ("user_australia", "Michael Reed", "michael@defibridge.local", "Password@123", "Australia", "sender", 6, "🧑‍💼"),
            ("user_malaysia", "Ahmad Razak", "ahmad@defibridge.local", "Password@123", "Malaysia", "receiver", 9, "👨‍⚕️"),
            ("user_usa", "John Smith", "john@defibridge.local", "Password@123", "USA", "sender", 2, "👨‍💻"),
            ("user_switzerland", "Sophie Blanc", "sophie@defibridge.local", "Password@123", "Switzerland", "receiver", 5, "👩‍🎨"),
            ("user_newzealand", "Olivia Brown", "olivia@defibridge.local", "Password@123", "New Zealand", "receiver", 7, "👩‍🌾"),
        ]
        for uid, name, email, password, country, role, idx, avatar in demo:
            wallet = deployment_users.get(uid, {}).get("address")
            if not wallet:
                wallet = get_account(idx).address
            db.add(User(
                id=uid,
                name=name,
                email=email,
                password_hash=get_password_hash(password),
                country=country,
                wallet_address=wallet,
                role=role,
                account_index=idx,
                avatar=avatar,
            ))
        db.add(AuditLog(actor_user_id="system", action="SEED", entity="DATABASE", details="Demo fintech users created"))
        db.commit()
    finally:
        db.close()

# ── Background blockchain event listener ─────────────────────────────────────

async def event_listener():
    """Poll for PaymentExecuted events and broadcast via WebSocket."""
    await asyncio.sleep(3)  # Wait for startup
    try:
        router = get_router()
        w3 = get_w3()
        last_block = w3.eth.block_number
    except Exception:
        return

    while True:
        try:
            current_block = w3.eth.block_number
            if current_block > last_block:
                try:
                    events = router.events.PaymentExecuted.get_logs(
                        from_block=last_block + 1,
                        to_block=current_block
                    )
                    for evt in events:
                        args = evt["args"]
                        payload = {
                            "type": "payment_executed",
                            "paymentId": args["paymentId"].hex(),
                            "sender":    args["sender"],
                            "receiver":  args["receiver"],
                            "tokenIn":   args["tokenIn"],
                            "tokenOut":  args["tokenOut"],
                            "amountIn":  from_wei(args["amountIn"]),
                            "amountOut": from_wei(args["amountOut"]),
                            "platformFee": from_wei(args["platformFee"]),
                            "hops":      args["hops"],
                            "memo":      args["memo"],
                            "timestamp": args["timestamp"],
                            "blockNumber": evt["blockNumber"],
                            "txHash":    evt["transactionHash"].hex(),
                        }
                        await manager.broadcast(payload)

                    # Also broadcast pool updates after any payment
                    if events:
                        pool_update = await _build_pool_update()
                        await manager.broadcast(pool_update)

                except Exception:
                    pass
                last_block = current_block
        except Exception:
            pass
        await asyncio.sleep(2)

async def _build_pool_update():
    pools_data = []
    for sym in get_pools():
        try:
            state = get_pool_state(sym)
            pools_data.append(state)
        except Exception:
            pass
    return {"type": "pool_update", "pools": pools_data, "timestamp": int(time.time())}

# ── App lifecycle ─────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_database()
    asyncio.create_task(event_listener())
    yield

app = FastAPI(
    title="DeFiBridge Global API",
    description="Cross-border DeFi payment platform backend",
    version="1.0.0",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_user_by_id(user_id: str) -> dict:
    users = get_users()
    if user_id not in users:
        raise HTTPException(404, f"User '{user_id}' not found")
    return users[user_id]

def _get_platform_user_by_id(user_id: str, db: Session) -> User:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(404, f"User '{user_id}' not found")
    return user

def _enrich_user(raw: dict) -> UserInfo:
    country = raw["country"]
    cm = COUNTRY_MAP[country]
    static = next((u for u in DEMO_USERS_STATIC if u["id"] == raw["id"]), {})
    return UserInfo(
        id=raw["id"], name=raw["name"], country=country,
        flag=cm["flag"], currency=cm["currency"], token=cm["token"],
        address=raw["address"], avatar=static.get("avatar", "👤")
    )

def _enrich_db_user(user: User) -> UserInfo:
    cm = COUNTRY_MAP[user.country]
    return UserInfo(
        id=user.id, name=user.name, country=user.country,
        flag=cm["flag"], currency=cm["currency"], token=cm["token"],
        address=user.wallet_address, avatar=user.avatar
    )

def _assert_contracts_deployed():
    w3 = get_w3()
    if not w3.is_connected():
        raise HTTPException(503, "Hardhat node is not running at http://127.0.0.1:8545")
    contracts = get_contracts()
    router_addr = Web3.to_checksum_address(contracts["PaymentRouter"])
    if len(w3.eth.get_code(router_addr)) == 0:
        raise HTTPException(
            503,
            "Smart contracts are not deployed on the active Hardhat chain. Keep `npx hardhat node` running, then run `npx hardhat run scripts/deploy.js --network localhost`, then restart backend."
        )

# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"name": "DeFiBridge Global API", "version": "1.0.0", "status": "online"}

@app.post("/auth/register", response_model=AuthResponse)
def register(req: RegisterRequest, db: Session = Depends(get_db)):
    cm = _country_meta(req.country)
    if req.role not in {"sender", "receiver", "admin"}:
        raise HTTPException(400, "Role must be sender, receiver, or admin")
    if db.query(User).filter(User.email == req.email.lower()).first():
        raise HTTPException(409, "Email already registered")
    existing_count = db.query(User).count()
    account_index = min(existing_count + 1, 9)
    user_id = f"user_{int(time.time())}_{existing_count + 1}"
    account = get_account(account_index)
    user = User(
        id=user_id,
        name=req.name,
        email=req.email.lower(),
        password_hash=get_password_hash(req.password),
        country=req.country,
        wallet_address=account.address,
        role=req.role,
        account_index=account_index,
        avatar="👤",
    )
    db.add(user)
    db.add(AuditLog(actor_user_id=user_id, action="REGISTER", entity="USER", details=f"{req.email} registered as {req.role}"))
    db.commit()
    db.refresh(user)
    token = create_access_token({"sub": user.id, "role": user.role})
    return AuthResponse(access_token=token, user=_auth_user(user))

@app.post("/auth/login", response_model=AuthResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower()).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "Invalid email or password")
    db.add(AuditLog(actor_user_id=user.id, action="LOGIN", entity="USER", details=user.email))
    db.commit()
    token = create_access_token({"sub": user.id, "role": user.role})
    return AuthResponse(access_token=token, user=_auth_user(user))

@app.get("/auth/me", response_model=AuthUser)
def me(current_user: User = Depends(get_current_user)):
    return _auth_user(current_user)

@app.get("/api/users", response_model=List[UserInfo])
def list_users(db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.asc()).all()
    return [_enrich_db_user(u) for u in users]

@app.get("/api/wallet/{user_id}/balances", response_model=List[WalletBalance])
def get_wallet_balances(user_id: str, db: Session = Depends(get_db)):
    _assert_contracts_deployed()
    user = _get_platform_user_by_id(user_id, db)
    addr = user.wallet_address
    tokens = get_tokens()
    result = []
    for symbol, token_addr in tokens.items():
        bal = get_balance(symbol, addr)
        if bal > 0:
            currency = symbol.replace("c", "")
            result.append(WalletBalance(token=symbol, currency=currency, balance=bal, address=token_addr))
    return result

@app.post("/api/wallet/mint")
def mint_tokens(req: MintRequest, db: Session = Depends(get_db)):
    user = _get_platform_user_by_id(req.user_id, db)
    deployer = get_account(0)
    token = get_token_contract(req.token_symbol)
    addr = Web3.to_checksum_address(user.wallet_address)
    receipt = send_tx(deployer, token.functions.mint(addr, to_wei(req.amount)))
    db.add(AuditLog(actor_user_id=req.user_id, action="MINT", entity="TOKEN", details=f"{req.amount} {req.token_symbol}"))
    db.commit()
    return {
        "status": "success",
        "tx_hash": receipt["transactionHash"].hex(),
        "minted": req.amount,
        "token": req.token_symbol,
        "recipient": addr,
    }

@app.post("/api/payment/quote", response_model=QuoteResponse)
def payment_quote(req: QuoteRequest):
    _assert_contracts_deployed()
    if req.sender_country not in COUNTRY_MAP:
        raise HTTPException(400, f"Unknown country: {req.sender_country}")
    if req.receiver_country not in COUNTRY_MAP:
        raise HTTPException(400, f"Unknown country: {req.receiver_country}")

    src_token = COUNTRY_MAP[req.sender_country]["token"]
    dst_token = COUNTRY_MAP[req.receiver_country]["token"]
    tokens    = get_tokens()
    pools     = get_pools()

    pool_path, token_path = get_route(src_token, dst_token, tokens, pools)

    pool_addrs  = [Web3.to_checksum_address(p) for p in pool_path]
    token_addrs = [Web3.to_checksum_address(t) for t in token_path]
    amount_wei  = to_wei(req.amount)

    router = get_router()
    try:
        result = router.functions.quoteRoutedPayment(pool_addrs, token_addrs, amount_wei).call()
    except BadFunctionCallOutput:
        raise HTTPException(503, "PaymentRouter call failed because deployed-addresses.json does not match the active Hardhat chain. Redeploy contracts on the currently running node.")
    intermediate_amts, final_out_wei, exchange_rate_raw, slippage_bps, platform_fee_wei = result

    # Build hop details
    token_symbols = [src_token] + (["USDc"] if len(token_path) == 3 else []) + [dst_token]
    hops = []
    for i in range(len(pool_path)):
        hops.append(HopInfo(
            hop=i + 1,
            token_in=token_symbols[i],
            token_out=token_symbols[i + 1],
            amount_in=from_wei(intermediate_amts[i]),
            amount_out=from_wei(intermediate_amts[i + 1]),
            pool=pool_path[i],
        ))

    route_label = " → ".join(token_symbols)
    return QuoteResponse(
        sender_country=req.sender_country,
        receiver_country=req.receiver_country,
        amount_in=req.amount,
        token_in=src_token,
        token_out=dst_token,
        final_amount_out=from_wei(final_out_wei),
        platform_fee=from_wei(platform_fee_wei),
        platform_fee_pct=0.30,
        exchange_rate=exchange_rate_raw / 1e18,
        total_slippage_bps=slippage_bps,
        estimated_time_seconds=30,
        hops=hops,
        pool_addresses=pool_path,
        token_addresses=[tokens[s] for s in token_symbols],
        route_label=route_label,
    )

@app.post("/api/payment/execute", response_model=PaymentResponse)
async def execute_payment(req: ExecutePaymentRequest):
    db = next(get_db())
    tx_record = None
    try:
        sender_db = _get_platform_user_by_id(req.sender_id, db)
        receiver_db = _get_platform_user_by_id(req.receiver_id, db)

        sender_country   = sender_db.country
        receiver_country = receiver_db.country
        sender_user = {"id": sender_db.id, "name": sender_db.name, "country": sender_db.country, "address": sender_db.wallet_address, "account_index": sender_db.account_index}
        receiver_user = {"id": receiver_db.id, "name": receiver_db.name, "country": receiver_db.country, "address": receiver_db.wallet_address, "account_index": receiver_db.account_index}
    finally:
        pass
    src_token = COUNTRY_MAP[sender_country]["token"]
    dst_token = COUNTRY_MAP[receiver_country]["token"]
    tokens = get_tokens()
    pools  = get_pools()

    pool_path, token_path = get_route(src_token, dst_token, tokens, pools)
    pool_addrs  = [Web3.to_checksum_address(p) for p in pool_path]
    token_addrs = [Web3.to_checksum_address(t) for t in token_path]
    amount_wei  = to_wei(req.amount)
    min_out_wei = to_wei(req.min_amount_out) if req.min_amount_out > 0 else 1

    sender_account  = get_account(sender_user["account_index"])
    receiver_addr   = Web3.to_checksum_address(receiver_user["address"])
    router          = get_router()
    router_addr     = Web3.to_checksum_address(get_contracts()["PaymentRouter"])
    src_token_contract = get_token_contract(src_token)

    tx_record = Transaction(
        sender_id=sender_db.id,
        receiver_id=receiver_db.id,
        sender_name=sender_db.name,
        receiver_name=receiver_db.name,
        sender_country=sender_country,
        receiver_country=receiver_country,
        token_in=src_token,
        token_out=dst_token,
        amount_in=req.amount,
        route_label=" → ".join([src_token] + (["USDc"] if src_token != "USDc" and dst_token != "USDc" else []) + [dst_token]),
        status="INITIATED",
        memo=req.memo,
    )
    db.add(tx_record)
    db.commit()
    db.refresh(tx_record)

    # Broadcast: payment started
    await manager.broadcast({
        "type": "payment_started",
        "status": "INITIATED",
        "sender": sender_user["name"],
        "receiver": receiver_user["name"],
        "amount": req.amount,
        "tokenIn": src_token,
        "tokenOut": dst_token,
        "timestamp": int(time.time()),
    })

    # Step 1: Approve router
    await manager.broadcast({"type": "payment_step", "step": 1, "label": "Approving token spend", "status": "pending"})
    tx_record.status = "APPROVED"
    db.commit()
    approve_receipt = send_tx(
        sender_account,
        src_token_contract.functions.approve(router_addr, amount_wei)
    )
    await manager.broadcast({"type": "payment_step", "step": 1, "label": "Approving token spend", "status": "done", "txHash": approve_receipt["transactionHash"].hex()})

    # Step 2: Execute routed payment
    await manager.broadcast({"type": "payment_step", "step": 2, "label": "Executing blockchain swap", "status": "pending"})
    tx_record.status = "SWAPPING"
    db.commit()
    exec_receipt = send_tx(
        sender_account,
        router.functions.executeRoutedPayment(
            pool_addrs, token_addrs, amount_wei, receiver_addr, min_out_wei, req.memo
        )
    )
    await manager.broadcast({"type": "payment_step", "step": 2, "label": "Executing blockchain swap", "status": "done", "txHash": exec_receipt["transactionHash"].hex()})

    # Decode PaymentExecuted event
    logs = router.events.PaymentExecuted.process_receipt(exec_receipt)
    if not logs:
        raise HTTPException(500, "PaymentExecuted event not found in receipt")
    evt = logs[0]["args"]
    tx_record.status = "COMPLETED"
    tx_record.tx_hash = exec_receipt["transactionHash"].hex()
    tx_record.payment_id = evt["paymentId"].hex()
    tx_record.amount_out = from_wei(evt["amountOut"])
    tx_record.platform_fee = from_wei(evt["platformFee"])
    tx_record.block_number = exec_receipt["blockNumber"]
    tx_record.gas_used = exec_receipt["gasUsed"]
    tx_record.completed_at = datetime.utcnow()
    db.add(Notification(
        user_id=receiver_db.id,
        title="Incoming international payment",
        message=f"{sender_db.name} sent {from_wei(evt['amountOut']):.4f} {dst_token}",
        type="payment_received",
    ))
    db.add(AuditLog(actor_user_id=sender_db.id, action="PAYMENT_COMPLETED", entity="TRANSACTION", details=tx_record.tx_hash))
    for state in [get_pool_state(sym) for sym in get_pools()]:
        db.add(PoolSnapshot(**state))
    db.commit()

    # Broadcast completion
    await manager.broadcast({
        "type": "payment_completed",
        "receiverId": receiver_db.id,
        "senderId": sender_db.id,
        "status": "COMPLETED",
        "txHash": exec_receipt["transactionHash"].hex(),
        "sender": sender_user["name"],
        "receiver": receiver_user["name"],
        "amountIn": from_wei(evt["amountIn"]),
        "amountOut": from_wei(evt["amountOut"]),
        "tokenIn": src_token,
        "tokenOut": dst_token,
        "timestamp": int(time.time()),
    })

    return PaymentResponse(
        tx_hash=exec_receipt["transactionHash"].hex(),
        payment_id=evt["paymentId"].hex(),
        sender=sender_user["address"],
        receiver=receiver_user["address"],
        amount_in=from_wei(evt["amountIn"]),
        amount_out=from_wei(evt["amountOut"]),
        token_in=src_token,
        token_out=dst_token,
        platform_fee=from_wei(evt["platformFee"]),
        hops=evt["hops"],
        memo=evt["memo"],
        block_number=exec_receipt["blockNumber"],
        timestamp=evt["timestamp"],
        status="confirmed",
    )

@app.get("/api/payment/history/{user_id}")
def payment_history(user_id: str, limit: int = 20, db: Session = Depends(get_db)):
    db_user = _get_platform_user_by_id(user_id, db)
    stored = db.query(Transaction).filter(
        (Transaction.sender_id == user_id) | (Transaction.receiver_id == user_id)
    ).order_by(Transaction.created_at.desc()).limit(limit).all()
    if stored:
        return {"user_id": user_id, "transactions": [{
            "txHash": t.tx_hash,
            "paymentId": t.payment_id,
            "sender": t.sender_name,
            "receiver": t.receiver_name,
            "tokenIn": t.token_in,
            "tokenOut": t.token_out,
            "amountIn": t.amount_in,
            "amountOut": t.amount_out,
            "platformFee": t.platform_fee,
            "memo": t.memo,
            "timestamp": int(t.created_at.timestamp()),
            "blockNumber": t.block_number,
            "status": t.status,
            "routeLabel": t.route_label,
            "direction": "sent" if t.sender_id == user_id else "received",
        } for t in stored]}
    user = {"address": db_user.wallet_address}
    addr = Web3.to_checksum_address(user["address"])
    w3   = get_w3()
    router = get_router()

    try:
        from_block = max(0, w3.eth.block_number - 10000)
        logs = router.events.PaymentExecuted.get_logs(from_block=from_block, to_block="latest")
        history = []
        for log in logs:
            a = log["args"]
            if a["sender"].lower() == addr.lower() or a["receiver"].lower() == addr.lower():
                history.append({
                    "txHash":      log["transactionHash"].hex(),
                    "paymentId":   a["paymentId"].hex(),
                    "sender":      a["sender"],
                    "receiver":    a["receiver"],
                    "tokenIn":     a["tokenIn"],
                    "tokenOut":    a["tokenOut"],
                    "amountIn":    from_wei(a["amountIn"]),
                    "amountOut":   from_wei(a["amountOut"]),
                    "platformFee": from_wei(a["platformFee"]),
                    "hops":        a["hops"],
                    "memo":        a["memo"],
                    "timestamp":   a["timestamp"],
                    "blockNumber": log["blockNumber"],
                    "direction":   "sent" if a["sender"].lower() == addr.lower() else "received",
                })
        return {"user_id": user_id, "transactions": list(reversed(history))[:limit]}
    except Exception as e:
        return {"user_id": user_id, "transactions": [], "error": str(e)}

@app.get("/api/pools/status", response_model=List[PoolStatus])
def pools_status():
    result = []
    for sym in get_pools():
        try:
            state = get_pool_state(sym)
            result.append(PoolStatus(**state))
        except Exception:
            pass
    return result

@app.get("/api/blockchain/verify/{tx_hash}")
def verify_transaction(tx_hash: str):
    w3 = get_w3()
    try:
        receipt = w3.eth.get_transaction_receipt(tx_hash)
        tx      = w3.eth.get_transaction(tx_hash)
        block   = w3.eth.get_block(receipt["blockNumber"])
    except Exception as e:
        raise HTTPException(404, f"Transaction not found: {e}")

    # Decode events
    router = get_router()
    events = []
    try:
        for log in router.events.PaymentExecuted.process_receipt(receipt):
            a = log["args"]
            events.append({
                "event": "PaymentExecuted",
                "paymentId":   a["paymentId"].hex(),
                "sender":      a["sender"],
                "receiver":    a["receiver"],
                "tokenIn":     a["tokenIn"],
                "tokenOut":    a["tokenOut"],
                "amountIn":    from_wei(a["amountIn"]),
                "amountOut":   from_wei(a["amountOut"]),
                "platformFee": from_wei(a["platformFee"]),
                "hops":        a["hops"],
                "memo":        a["memo"],
                "timestamp":   a["timestamp"],
            })
    except Exception:
        pass

    return TxVerification(
        tx_hash=tx_hash,
        block_number=receipt["blockNumber"],
        status="success" if receipt["status"] == 1 else "failed",
        from_address=tx["from"],
        to_address=tx["to"],
        gas_used=receipt["gasUsed"],
        timestamp=block["timestamp"],
        events=events,
    )

@app.get("/api/notifications/{user_id}")
def notifications(user_id: str, db: Session = Depends(get_db)):
    _get_platform_user_by_id(user_id, db)
    rows = db.query(Notification).filter(Notification.user_id == user_id).order_by(Notification.created_at.desc()).limit(50).all()
    return [{
        "id": n.id,
        "title": n.title,
        "message": n.message,
        "type": n.type,
        "is_read": bool(n.is_read),
        "created_at": n.created_at.isoformat(),
    } for n in rows]

@app.get("/api/admin/analytics", response_model=AdminAnalytics)
def admin_analytics(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    pools = pools_status()
    users = db.query(User).order_by(User.created_at.desc()).all()
    txs = db.query(Transaction).order_by(Transaction.created_at.desc()).limit(100).all()
    total_volume = sum(t.amount_in for t in txs if t.status == "COMPLETED")
    fees = sum(t.platform_fee for t in txs if t.status == "COMPLETED")
    by_country = db.query(Transaction.sender_country, func.sum(Transaction.amount_in)).group_by(Transaction.sender_country).all()
    by_status = db.query(Transaction.status, func.count(Transaction.id)).group_by(Transaction.status).all()
    return AdminAnalytics(
        total_users=len(users),
        total_transactions=db.query(Transaction).count(),
        total_volume_usd_estimate=round(total_volume, 4),
        fees_collected=round(fees, 4),
        active_pools=len(pools),
        completed_transactions=db.query(Transaction).filter(Transaction.status == "COMPLETED").count(),
        failed_transactions=db.query(Transaction).filter(Transaction.status == "FAILED").count(),
        pools=[p.model_dump() for p in pools],
        users=[{
            "id": u.id,
            "name": u.name,
            "email": u.email,
            "country": u.country,
            "role": u.role,
            "wallet_address": u.wallet_address,
        } for u in users],
        transactions=[{
            "id": t.id,
            "tx_hash": t.tx_hash,
            "sender": t.sender_name,
            "receiver": t.receiver_name,
            "amount_in": t.amount_in,
            "amount_out": t.amount_out,
            "token_in": t.token_in,
            "token_out": t.token_out,
            "status": t.status,
            "block_number": t.block_number,
            "created_at": t.created_at.isoformat(),
        } for t in txs],
        volume_by_country=[{"country": c or "Unknown", "volume": float(v or 0)} for c, v in by_country],
        status_breakdown=[{"status": s or "UNKNOWN", "count": int(c)} for s, c in by_status],
    )

# ── WebSocket ─────────────────────────────────────────────────────────────────

@app.websocket("/ws/payments")
async def ws_payments(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Send initial pool snapshot
        pool_update = await _build_pool_update()
        await websocket.send_json(pool_update)
        await websocket.send_json({"type": "connected", "message": "DeFiBridge live feed active"})

        # Keep alive
        while True:
            data = await asyncio.wait_for(websocket.receive_text(), timeout=30)
            if data == "ping":
                await websocket.send_json({"type": "pong"})
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    finally:
        manager.disconnect(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
