"""
DeFiBridge Global — Pydantic Models
"""

from pydantic import BaseModel, Field
from typing import List, Optional

class MintRequest(BaseModel):
    user_id: str
    token_symbol: str
    amount: float = Field(gt=0, description="Amount in human units (not wei)")

class QuoteRequest(BaseModel):
    sender_country: str
    receiver_country: str
    amount: float = Field(gt=0)

class ExecutePaymentRequest(BaseModel):
    sender_id: str
    receiver_id: str
    amount: float = Field(gt=0)
    min_amount_out: float = Field(default=0.0)
    memo: str = Field(default="DeFiBridge cross-border transfer")

class HopInfo(BaseModel):
    hop: int
    token_in: str
    token_out: str
    amount_in: float
    amount_out: float
    pool: str

class QuoteResponse(BaseModel):
    sender_country: str
    receiver_country: str
    amount_in: float
    token_in: str
    token_out: str
    final_amount_out: float
    platform_fee: float
    platform_fee_pct: float
    exchange_rate: float
    total_slippage_bps: float
    estimated_time_seconds: int
    hops: List[HopInfo]
    pool_addresses: List[str]
    token_addresses: List[str]
    route_label: str

class PaymentResponse(BaseModel):
    tx_hash: str
    payment_id: str
    sender: str
    receiver: str
    amount_in: float
    amount_out: float
    token_in: str
    token_out: str
    platform_fee: float
    hops: int
    memo: str
    block_number: int
    timestamp: int
    status: str

class PoolStatus(BaseModel):
    pair: str
    pool_address: str
    token_a: str
    token_b: str
    reserve_a: float
    reserve_b: float
    spot_price: float
    total_liquidity_usd: float

class WalletBalance(BaseModel):
    token: str
    currency: str
    balance: float
    address: str

class UserInfo(BaseModel):
    id: str
    name: str
    country: str
    flag: str
    currency: str
    token: str
    address: str
    avatar: str

class TxVerification(BaseModel):
    tx_hash: str
    block_number: int
    status: str
    from_address: str
    to_address: str
    gas_used: int
    timestamp: int
    events: List[dict]

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str = Field(min_length=6)
    country: str
    role: str = "sender"

class LoginRequest(BaseModel):
    email: str
    password: str

class OTPRequest(BaseModel):
    email: str
    password: Optional[str] = None
    purpose: str = "login"

class OTPVerifyRequest(BaseModel):
    email: str
    otp: str = Field(min_length=6, max_length=6)
    purpose: str = "login"

class AuthUser(BaseModel):
    id: str
    name: str
    email: str
    country: str
    flag: str
    currency: str
    token: str
    wallet_address: str
    role: str
    avatar: str

class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUser

class AdminAnalytics(BaseModel):
    total_users: int
    total_transactions: int
    total_volume_usd_estimate: float
    fees_collected: float
    active_pools: int
    completed_transactions: int
    failed_transactions: int
    pools: List[dict]
    users: List[dict]
    transactions: List[dict]
    volume_by_country: List[dict]
    status_breakdown: List[dict]
