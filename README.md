# DeFiBridge Global

> Blockchain-based cross-border payment platform using DeFi AMM liquidity pools.  
> **Academic project — Semester VI, Blockchain and Its Applications**

---

## Architecture

```
Sender → PaymentRouter.sol → [INRc/USDc pool] → [USDc/GBPc pool] → Receiver
```

All transfers route through a USD hub via Solidity `x·y=k` AMM smart contracts.

**Contracts:**
| Contract | Purpose |
|---|---|
| `StablecoinToken.sol` | ERC-20 mock fiat stablecoin (9 tokens) |
| `LiquidityPool.sol` | AMM x·y=k pool with LP tokens |
| `PaymentRouter.sol` | N-hop dynamic payment routing |
| `PoolRegistry.sol` | Token pair → pool mapping |

**Supported Corridors:** India · USA · UK · Germany · Switzerland · Australia · New Zealand · Singapore · Malaysia

---

## Prerequisites

- Node.js ≥ 18
- Python ≥ 3.10
- npm

---

## Setup (3 terminals)

### Terminal 1 — Hardhat Blockchain Node

```bash
cd "d:\Desktop\Sem VI\Block Chain and Its Applications\Final_Endsem"
npm install
npx hardhat node
```

### Terminal 2 — Deploy Contracts + Seed Liquidity

> Wait for node to start, then in a **new terminal**:

```bash
cd "d:\Desktop\Sem VI\Block Chain and Its Applications\Final_Endsem"
npm run deploy
```

This will:
- Deploy 9 stablecoin tokens
- Deploy 8 AMM liquidity pools with realistic reserves
- Deploy PaymentRouter + PoolRegistry
- Mint demo tokens to 9 country users
- Write `deployed-addresses.json`

### Terminal 3 — FastAPI Backend

```bash
cd "d:\Desktop\Sem VI\Block Chain and Its Applications\Final_Endsem\backend"
pip install -r requirements.txt
python main.py
```

Backend runs at: **http://localhost:8000**  
API docs: **http://localhost:8000/docs**

### Terminal 4 — React Frontend

```bash
cd "d:\Desktop\Sem VI\Block Chain and Its Applications\Final_Endsem\frontend"
npm install
npm run dev
```

Frontend runs at: **http://localhost:3000**

---

## Demo Flow

1. Open **http://localhost:3000**
2. Go to **Send Payment**
3. Select **Sender**: Arjun Kumar (India) / **Receiver**: Emma Williams (UK)
4. Enter amount: `50000` INR
5. Click **Get Quote** → see `INRc → USDc → GBPc` route breakdown
6. Click **Execute Payment** → watch blockchain confirmation steps
7. Open **Receive** tab → select Emma Williams → see updated GBP balance
8. Open **Explorer** → paste TX hash → decode PaymentExecuted event

---

## Pool Liquidity (Seeded)

| Pool       | Foreign Reserve | USD Reserve | Rate |
|------------|----------------|-------------|------|
| INRc/USDc  | 8,300,000 INR  | 100,000 USD | 83   |
| EURc/USDc  | 92,000 EUR     | 100,000 USD | 1.087|
| GBPc/USDc  | 79,000 GBP     | 100,000 USD | 1.265|
| CHFc/USDc  | 91,000 CHF     | 100,000 USD | 1.099|
| AUDc/USDc  | 153,000 AUD    | 100,000 USD | 0.653|
| NZDc/USDc  | 164,000 NZD    | 100,000 USD | 0.610|
| SGDc/USDc  | 135,000 SGD    | 100,000 USD | 0.741|
| MYRc/USDc  | 470,000 MYR    | 100,000 USD | 0.213|

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET  | `/api/users` | List all demo users |
| GET  | `/api/wallet/{id}/balances` | Token balances |
| POST | `/api/wallet/mint` | Mint tokens to user |
| POST | `/api/payment/quote` | Route quote with hop breakdown |
| POST | `/api/payment/execute` | Execute cross-border payment |
| GET  | `/api/payment/history/{id}` | Transaction history |
| GET  | `/api/pools/status` | AMM pool reserves |
| GET  | `/api/blockchain/verify/{hash}` | TX verification + event decoding |
| WS   | `/ws/payments` | Live payment + pool updates |

---

## Smart Contract Design

### PaymentRouter — N-Hop Routing

```
executeRoutedPayment(
  address[] pools,    // [INR_USD_pool, USD_GBP_pool]
  address[] tokens,   // [INRc, USDc, GBPc]
  uint256 amountIn,   // 50000 * 1e18
  address receiver,
  uint256 minOut,     // slippage guard
  string memo
)
```

### AMM Formula (x·y=k)

```
dy = (Y × dx × 997) / (X × 1000 + dx × 997)
fee = 0.3% on each swap
```

---

## Demo Users

| User | Country | Token | Account |
|------|---------|-------|---------|
| Arjun Kumar | India | INRc | Account[1] |
| John Smith | USA | USDc | Account[2] |
| Emma Williams | UK | GBPc | Account[3] |
| Hans Mueller | Germany | EURc | Account[4] |
| Sophie Blanc | Switzerland | CHFc | Account[5] |
| Liam Johnson | Australia | AUDc | Account[6] |
| Olivia Brown | New Zealand | NZDc | Account[7] |
| Wei Chen | Singapore | SGDc | Account[8] |
| Ahmad Razak | Malaysia | MYRc | Account[9] |
