/**
 * DeFiBridge Global — Full Deployment Script
 *
 * Deploys:
 *   1. 9 StablecoinToken contracts (INRc, USDc, EURc, GBPc, CHFc, AUDc, NZDc, SGDc, MYRc)
 *   2. PoolRegistry
 *   3. PaymentRouter
 *   4. 8 LiquidityPool contracts (all paired with USDc as hub)
 *   5. Registers every pool in PoolRegistry + PaymentRouter
 *   6. Seeds LARGE realistic liquidity reserves
 *   7. Mints demo tokens to 9 country users (accounts 1-9)
 *   8. Writes deployed-addresses.json
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// ── Exchange rates vs USD (realistic mid-market) ─────────────────────────────
// Pool reserves: tokenNonUSD / USD  — scale to 100,000 USD per pool
const POOL_CONFIG = [
  { symbol: "INRc", usdAmount: 100_000, foreignAmount: 8_300_000, pair: "INRc/USDc" },  // 1 USD = 83 INR
  { symbol: "EURc", usdAmount: 100_000, foreignAmount:    92_000, pair: "EURc/USDc" },  // 1 EUR = 1.087 USD
  { symbol: "GBPc", usdAmount: 100_000, foreignAmount:    79_000, pair: "GBPc/USDc" },  // 1 GBP = 1.265 USD
  { symbol: "CHFc", usdAmount: 100_000, foreignAmount:    91_000, pair: "CHFc/USDc" },  // 1 CHF = 1.099 USD
  { symbol: "AUDc", usdAmount: 100_000, foreignAmount:   153_000, pair: "AUDc/USDc" },  // 1 AUD = 0.653 USD
  { symbol: "NZDc", usdAmount: 100_000, foreignAmount:   164_000, pair: "NZDc/USDc" },  // 1 NZD = 0.610 USD
  { symbol: "SGDc", usdAmount: 100_000, foreignAmount:   135_000, pair: "SGDc/USDc" },  // 1 SGD = 0.741 USD
  { symbol: "MYRc", usdAmount: 100_000, foreignAmount:   470_000, pair: "MYRc/USDc" },  // 1 MYR = 0.213 USD
];

// ── Mock country users (Hardhat accounts 1–9) ────────────────────────────────
const DEMO_USERS = [
  { id: "user_india",       name: "Arjun Kumar",   country: "India",       currency: "INRc", idx: 1 },
  { id: "user_usa",         name: "John Smith",    country: "USA",         currency: "USDc", idx: 2 },
  { id: "user_uk",          name: "Emma Williams", country: "UK",          currency: "GBPc", idx: 3 },
  { id: "user_germany",     name: "Hans Mueller",  country: "Germany",     currency: "EURc", idx: 4 },
  { id: "user_switzerland", name: "Sophie Blanc",  country: "Switzerland", currency: "CHFc", idx: 5 },
  { id: "user_australia",   name: "Liam Johnson",  country: "Australia",   currency: "AUDc", idx: 6 },
  { id: "user_newzealand",  name: "Olivia Brown",  country: "New Zealand", currency: "NZDc", idx: 7 },
  { id: "user_singapore",   name: "Wei Chen",      country: "Singapore",   currency: "SGDc", idx: 8 },
  { id: "user_malaysia",    name: "Ahmad Razak",   country: "Malaysia",    currency: "MYRc", idx: 9 },
];

// Initial user balances (in local currency units)
const USER_MINT_AMOUNTS = {
  INRc: 1_000_000,  EURc: 50_000, GBPc: 40_000,  CHFc: 50_000,
  AUDc: 80_000,     NZDc: 90_000, SGDc: 70_000,   MYRc: 250_000,
  USDc: 25_000,
};

const DECIMALS = 18;
const E18 = BigInt(10 ** DECIMALS);

function toWei(amount) {
  return BigInt(Math.round(amount)) * E18;
}

async function main() {
  const accounts = await ethers.getSigners();
  const deployer = accounts[0];
  console.log("\n🚀 DeFiBridge Global — Deployment Started");
  console.log(`   Deployer: ${deployer.address}\n`);

  // ── Step 1: Deploy Stablecoins ───────────────────────────────────────────
  console.log("📦 Step 1: Deploying Stablecoin Tokens...");
  const TokenFactory = await ethers.getContractFactory("StablecoinToken");

  const TOKEN_META = [
    { name: "Indian Rupee Coin",         symbol: "INRc", code: "INR" },
    { name: "US Dollar Coin",            symbol: "USDc", code: "USD" },
    { name: "Euro Coin",                 symbol: "EURc", code: "EUR" },
    { name: "British Pound Coin",        symbol: "GBPc", code: "GBP" },
    { name: "Swiss Franc Coin",          symbol: "CHFc", code: "CHF" },
    { name: "Australian Dollar Coin",    symbol: "AUDc", code: "AUD" },
    { name: "New Zealand Dollar Coin",   symbol: "NZDc", code: "NZD" },
    { name: "Singapore Dollar Coin",     symbol: "SGDc", code: "SGD" },
    { name: "Malaysian Ringgit Coin",    symbol: "MYRc", code: "MYR" },
  ];

  const tokens = {};
  for (const meta of TOKEN_META) {
    const t = await TokenFactory.deploy(meta.name, meta.symbol, meta.code, DECIMALS, deployer.address);
    await t.waitForDeployment();
    tokens[meta.symbol] = t;
    console.log(`   ✓ ${meta.symbol} deployed at ${await t.getAddress()}`);
  }

  // ── Step 2: Deploy PoolRegistry ──────────────────────────────────────────
  console.log("\n📦 Step 2: Deploying PoolRegistry...");
  const RegistryFactory = await ethers.getContractFactory("PoolRegistry");
  const registry = await RegistryFactory.deploy(deployer.address);
  await registry.waitForDeployment();
  console.log(`   ✓ PoolRegistry at ${await registry.getAddress()}`);

  // ── Step 3: Deploy PaymentRouter ─────────────────────────────────────────
  console.log("\n📦 Step 3: Deploying PaymentRouter...");
  const RouterFactory = await ethers.getContractFactory("PaymentRouter");
  const router = await RouterFactory.deploy(await registry.getAddress(), deployer.address);
  await router.waitForDeployment();
  console.log(`   ✓ PaymentRouter at ${await router.getAddress()}`);

  // ── Step 4: Deploy & Seed Liquidity Pools ────────────────────────────────
  console.log("\n📦 Step 4: Deploying & Seeding Liquidity Pools...");
  const PoolFactory = await ethers.getContractFactory("LiquidityPool");
  const pools = {};

  for (const cfg of POOL_CONFIG) {
    const foreignToken = tokens[cfg.symbol];
    const usdToken     = tokens["USDc"];
    const foreignAddr  = await foreignToken.getAddress();
    const usdAddr      = await usdToken.getAddress();

    // Deploy pool (foreignToken = tokenA, USDc = tokenB)
    const lpName   = `${cfg.symbol}/USDc LP`;
    const lpSymbol = `${cfg.symbol.replace("c","")}-USD-LP`;
    const pool = await PoolFactory.deploy(foreignAddr, usdAddr, lpName, lpSymbol);
    await pool.waitForDeployment();
    const poolAddr = await pool.getAddress();
    pools[cfg.symbol] = pool;

    // Mint seed liquidity to deployer
    const foreignAmt = toWei(cfg.foreignAmount);
    const usdAmt     = toWei(cfg.usdAmount);
    await foreignToken.mint(deployer.address, foreignAmt);
    await usdToken.mint(deployer.address, usdAmt);

    // Approve pool to pull from deployer
    await foreignToken.approve(poolAddr, foreignAmt);
    await usdToken.approve(poolAddr, usdAmt);

    // Add liquidity
    await pool.addLiquidity(foreignAmt, usdAmt, 1n, 1n);

    // Register in PoolRegistry
    await registry.registerPool(foreignAddr, usdAddr, poolAddr, cfg.pair);

    console.log(`   ✓ Pool ${cfg.pair} — reserves: ${cfg.foreignAmount.toLocaleString()} / ${cfg.usdAmount.toLocaleString()} USD`);
  }

  // ── Step 5: Mint demo tokens to each user ────────────────────────────────
  console.log("\n📦 Step 5: Minting demo tokens to country users...");
  for (const user of DEMO_USERS) {
    const userAddr = accounts[user.idx].address;
    // Mint native currency + some USD for convenience
    const nativeSymbol = user.currency;
    const nativeAmt    = USER_MINT_AMOUNTS[nativeSymbol];
    await tokens[nativeSymbol].mint(userAddr, toWei(nativeAmt));
    await tokens["USDc"].mint(userAddr, toWei(USER_MINT_AMOUNTS["USDc"]));
    console.log(`   ✓ ${user.name} (${user.country}): ${nativeAmt.toLocaleString()} ${nativeSymbol} + 25,000 USDc`);
  }

  // ── Step 6: Save addresses to JSON ───────────────────────────────────────
  console.log("\n📦 Step 6: Writing deployed-addresses.json...");

  const tokenAddrs = {};
  for (const [sym, t] of Object.entries(tokens)) {
    tokenAddrs[sym] = await t.getAddress();
  }

  const poolAddrs = {};
  for (const [sym, p] of Object.entries(pools)) {
    poolAddrs[sym] = await p.getAddress();
  }

  const userAddrs = {};
  for (const user of DEMO_USERS) {
    userAddrs[user.id] = {
      ...user,
      address: accounts[user.idx].address,
      privateKey: accounts[user.idx].privateKey ?? "(use hardhat node key)",
    };
  }

  const deployment = {
    network:       "localhost",
    chainId:       31337,
    deployedAt:    new Date().toISOString(),
    deployer:      deployer.address,
    contracts: {
      PoolRegistry: await registry.getAddress(),
      PaymentRouter: await router.getAddress(),
    },
    tokens:  tokenAddrs,
    pools:   poolAddrs,
    users:   userAddrs,
    poolConfig: POOL_CONFIG,
  };

  const outPath = path.join(__dirname, "..", "deployed-addresses.json");
  fs.writeFileSync(outPath, JSON.stringify(deployment, null, 2));
  console.log(`   ✓ Saved to deployed-addresses.json`);

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log("\n✅ DeFiBridge Global Deployment Complete!");
  console.log("═══════════════════════════════════════════════");
  console.log(`   Tokens deployed:  ${Object.keys(tokenAddrs).length}`);
  console.log(`   Pools seeded:     ${Object.keys(poolAddrs).length}`);
  console.log(`   Demo users:       ${DEMO_USERS.length}`);
  console.log(`   PaymentRouter:    ${await router.getAddress()}`);
  console.log(`   PoolRegistry:     ${await registry.getAddress()}`);
  console.log("═══════════════════════════════════════════════\n");
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
