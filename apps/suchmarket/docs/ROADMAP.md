# such.market roadmap

Marketplace surface: **LSSVM pools**, **auctions**, **fixed-price**, and (before such.market launch) **barter** on Seaport. Minting and collection launches stay in **cryptoart.studio**.

## Launch phasing

| Phase | Products | Role |
| --- | --- | --- |
| **Day one** | **cryptoart.social** + **cryptoart.studio** | Public front door + creator/mint/list tooling |
| **Phase two** | **such.market** | Full market — ship at **“such market wow”** (not a thin MVP) |

**Go-to-market:** Social and studio lead day one. **such.market** stays behind them until the product is complete: pools, auction-house listings (sell + buy), embeds, multi-chain wiring, and **barter** per [BARTER_OFFERS.md](./BARTER_OFFERS.md). It is not the primary marketing entry point on day one; when it launches, it should feel finished.

### such.market wow — build order (agent-owned unless noted)

1. **Marketplace completeness** — `/sell` polish, fixed-price **buy**, auction bid UX, home/empty states that match reality (not “coming soon” stubs).
2. **Indexer / browse** — production Postgres + cron (**Max**); auction discovery without RPC-only fallbacks.
3. **Barter (Seaport 1.6)** — order book, sign/fulfill UI, fees, verification — design in BARTER_OFFERS; **Max** deploys `BarterFeeConfig` + conduit when needed.
4. **Embeds + deep links** — cryptoart.social / studio → pools, auctions, barter.
5. **Ethereum LSSVM** — **Max** deploys; agent wires addresses + polish (ERC-20 pools, royalties UX).

**Listing flows (two surfaces, one auction-house contract):**

1. **Studio (cryptoart-studio repo)** — creators list **directly onto the marketplace contract** from studio workflows (mints, launches) **without visiting such.market**. Document the dependency here only; implementation is not in this repo.
2. **such.market Sell (`/sell`)** — any holder can list **auction** or **fixed-price** on the **same marketplace contract** (wallet → NFT picker → `createListing`).

**Create listing CTAs** in the app point at **`/sell`** (not studio deep-links). **Create pool** remains **`/create`**.

## Done (this branch / PR #4)

- [x] **Pools UI** — browse, pool detail, buy/sell via VeryFastRouter (721 any-N + specific IDs).
- [x] **Multi-chain config** — Base (`8453`), Base Sepolia (`84532`), Ethereum (`1` — LSSVM addresses via env after deploy).
- [x] **Address alignment** — `apps/suchmarket` + `@mxjxn/lssvm-abis` match Base mainnet (`0xF6B4…` / `0x4352…`) and Base Sepolia deployment docs; RPC verification script `apps/suchmarket/scripts/verify-lssvm-deployments.ts`.
- [x] **Indexer** — Postgres schema + cron sync + CLI (`apps/suchmarket/indexer/`).
- [x] **Auctions** — marketplace listings API + `/auctions` UI; **production requires Postgres indexer** (RPC `CreateListing` scan is dev-only).
- [x] **LSSVM spike (Base Sepolia)** — Foundry fork tests `packages/lssvm-contracts/test/SuchmarketBaseSepoliaFork.t.sol`; vitest quote decomposition aligned to fork fixtures.

## Spike results (summary)

| Check | Result |
| --- | --- |
| Factory + router bytecode on Base Sepolia | OK |
| Four curves + router whitelisted | OK |
| Config vs deployment docs (`84532`, `8453`) | OK |
| Fork E2E swaps (create pool → router buy → sell) | **Manual / local only** (not in CI) |
| App quote math vs contract quote fields | Vitest fixtures from fork |

**Fork tests (manual):** CI runs scoped bonding-curve unit tests only. To run Base Sepolia fork smoke tests locally (needs RPC, no secrets in CI):

```bash
cd packages/lssvm-contracts
forge test --match-path 'test/SuchmarketBaseSepoliaFork.t.sol' -vvv
```

Default RPC: `foundry.toml` `base_sepolia` endpoint; override with `FOUNDRY_ETH_RPC_URL` if needed.

## Ethereum mainnet LSSVM — decision & deploy plan (Max)

**Decision:** Deploy **our own** LSSVM stack on Ethereum mainnet (chain `1`) so we control the factory, router whitelist, and **protocol fees**. Do **not** point such.market at sudoswap's canonical factory/router.

**App wiring:** After deploy, set `NEXT_PUBLIC_FACTORY_ADDRESS_1`, `NEXT_PUBLIC_ROUTER_ADDRESS_1`, indexer start blocks, and RPC in Vercel / local env (`ENV_VARS.md`). `@mxjxn/lssvm-abis` does not ship Ethereum factory/router addresses until you add them post-deploy.

### Scripts to reuse (`packages/lssvm-contracts`)

| Path | When to use |
| --- | --- |
| [`script/DeployForBase.s.sol`](../../../packages/lssvm-contracts/script/DeployForBase.s.sol) | **Primary template** for Ethereum: deploys `RoyaltyEngine`, pair templates, `LSSVMPairFactory`, `VeryFastRouter`, then whitelists **stateless** bonding curves already on Ethereum and whitelists the router. Follow [`DEPLOY_BASE.md`](../../../packages/lssvm-contracts/DEPLOY_BASE.md) flow with **Ethereum RPC**, **Etherscan** verification, and **Ethereum curve addresses** (README [Deployments — Ethereum Mainnet](../../../README.md)): Linear `0xe5d78fec…`, Exponential `0xfa056C60…`, XYK `0xc7fB91B6…`, GDA `0x1fD5876d…`. Today the script hardcodes **Base** curve constants — Max should fork the script or swap constants before broadcast (no agent deploy). |
| [`script/DeployAll.s.sol`](../../../packages/lssvm-contracts/script/DeployAll.s.sol) | Full protocol deploy (own bonding curves, property checkers, settings). Heavier gas; use only if you need custom curves or settings factories on day one. |
| [`script/DeployForBaseTestnet.s.sol`](../../../packages/lssvm-contracts/script/DeployForBaseTestnet.s.sol) | Reference for testnet + test NFTs (already done for Base Sepolia). |
| [`script/DeployTestNFTs.s.sol`](../../../packages/lssvm-contracts/script/DeployTestNFTs.s.sol) | Optional test NFTs on a testnet; not required for Ethereum mainnet launch. |

### Factory fee settings (set at deploy + optional owner updates)

Configured in the `LSSVMPairFactory` constructor via deploy env (see `DeployForBase.s.sol`):

| Setting | Env var (Foundry, local only) | On-chain |
| --- | --- | --- |
| Protocol fee recipient | `PROTOCOL_FEE_RECIPIENT` | `protocolFeeRecipient` — **deployer wallet at Ethereum mainnet launch**; treasury/multisig later via factory owner controls (Max deploys locally; agents do not set addresses or keys) |
| Protocol fee rate | `PROTOCOL_FEE_MULTIPLIER` | `protocolFeeMultiplier` — **1e18 = 100%** of trade; max **`0.1e18` (10%)** per `MAX_PROTOCOL_FEE`. Example: `10000000000000000` = **1%** (same default as `DEPLOY_BASE.md`) |
| Factory admin | `FACTORY_OWNER` | `owner()` — can `changeProtocolFeeRecipient`, `changeProtocolFeeMultiplier`, whitelist curves/routers |
| Royalties | `ROYALTY_REGISTRY` | Passed into `RoyaltyEngine` — use Manifold universal registry where applicable (see `DEPLOY_BASE.md`) |

Post-deploy owner calls if needed: `changeProtocolFeeRecipient`, `changeProtocolFeeMultiplier`, `setBondingCurveAllowed`, `setRouterAllowed`.

Pool-level **LP fees** are per-pair `fee` at pool creation (trader/app), separate from protocol fee multiplier.

### Max local checklist (keys stay on Max's machine)

Agents do **not** run broadcast or touch `.env*` files.

1. **Prep**
   - [ ] Foundry installed; `cd packages/lssvm-contracts` && `forge build`
   - [ ] Ethereum mainnet RPC URL (Alchemy/Infura/etc.)
   - [ ] Deployer wallet funded with ETH for gas
   - [ ] Set `PROTOCOL_FEE_RECIPIENT` to **deployer wallet** at launch; `PROTOCOL_FEE_MULTIPLIER` as desired; `FACTORY_OWNER` (multisig when ready)
   - [ ] Create `packages/lssvm-contracts/.env.local` with `RPC_URL`, `PRIVATE_KEY`, `ETHERSCAN_API_KEY`, `ROYALTY_REGISTRY`, `PROTOCOL_FEE_RECIPIENT`, `PROTOCOL_FEE_MULTIPLIER`, `FACTORY_OWNER` (per `DEPLOY_BASE.md`; never commit)

2. **Deploy**
   - [ ] Adapt `DeployForBase.s.sol` for Ethereum mainnet curve addresses (or equivalent script)
   - [ ] `forge script script/DeployForBase.s.sol:DeployForBase --rpc-url $RPC_URL --broadcast --verify` (or your Ethereum script name) **from Max's machine only**

3. **Verify on-chain**
   - [ ] `cast call $FACTORY "owner()"`, `"protocolFeeRecipient()"`, `"protocolFeeMultiplier()"`
   - [ ] All four curves `bondingCurveAllowed` == true
   - [ ] `routerStatus(yourRouter)` == allowed
   - [ ] Optional: run a small TRADE pool create + VeryFastRouter buy/sell on mainnet

4. **Publish addresses**
   - [ ] Add deployment summary markdown under `packages/lssvm-contracts/` (mirror `BASE_DEPLOYMENT_SUMMARY.md`)
   - [ ] Update `@mxjxn/lssvm-abis` with chain `1` factory/router (and curve addresses if you document them)
   - [ ] Vercel / such.market: `NEXT_PUBLIC_FACTORY_ADDRESS_1`, `NEXT_PUBLIC_ROUTER_ADDRESS_1`, `NEXT_PUBLIC_ETHEREUM_RPC_URL`, `INDEXER_FACTORY_START_BLOCK_1`, `INDEXER_MARKETPLACE_START_BLOCK_1`

5. **Do not**
   - [ ] Point production at sudoswap canonical factory `0xA020…` / router `0x090C…`
   - [ ] Commit private keys or `.env.local`

## Remaining — marketplace sell / buy

| Step | Owner |
| --- | --- |
| **`/sell` UX** — auction + fixed-price on marketplace contract (same ABI as studio; any owned NFT) | **Done** (iterate polish) |
| Wire to marketplace `createListing` + validation | **Done** |
| Link from home “Create listing” and legacy `/create/auction`, `/create/fixed-price` | **Done** |
| Fixed-price **buy** on listing detail (`bid` with ask) | **Done** (ETH; ERC-20 approval next) |
| Royalties / readiness hints on sell | Agent |

## Remaining — Sepolia beta

| Step | Owner |
| --- | --- |
| Vercel Postgres `DATABASE_URL` + Vercel cron for indexer (**production hosting — decided**; required for production auction browse) | **Max** |
| Vercel project for `apps/suchmarket`, preview URLs | **Max** |
| Cron secret / `CRON_SECRET` for indexer route | **Max** |
| Base Sepolia marketplace contract + `NEXT_PUBLIC_MARKETPLACE_ADDRESS_84532` (auctions UI hidden until set) | **Max** |
| SettingsFactory + property-checker pools in UI | Agent + **Max** (deploy checker addresses if needed) |
| Royalties UX for studio collections (2981 / engine hints) | Agent |
| QA on live Sepolia pools + TestNFT contracts | Agent + Max |

## Monorepo split (post-relaunch)

The legacy **cryptoart-studio** monorepo still bundles **studio** (creator/auction tools) and **cryptoart.social** (feed/embed surfaces). Post-relaunch, split them into separate repositories without breaking shared LSSVM/market packages.

| Step | Owner | Notes |
| --- | --- | --- |
| Extract shared npm packages (`@mxjxn/lssvm-abis`, any future shared UI/utils) | Agent + **Max** | Publish or vendor from one canonical repo first |
| `git subtree` / `git filter-repo` split: `studio` app + its-only docs | **Max** | Keep AGPL license and deployment history where possible |
| `git subtree` / `git filter-repo` split: `cryptoart.social` app + embed docs | **Max** | Point embeds at production `such.market` URLs |
| Retire or archive the combined monorepo | **Max** | README redirects to the three products |

**Repo roles after such.market import:**

- **`mxjxn/such-lssvm`** — generic, unbranded LSSVM reference (contracts toolbelt, deploy scripts, upstream-oriented docs). No such.market branding or production deployment addresses as source of truth.
- **`mxjxn/such.market`** (this repo) — branded **such.market** product: `apps/suchmarket`, branded deployments, operator runbooks (`ROADMAP.md`, `ENV_VARS.md`), and marketplace-specific Foundry smoke tests.

Studio and cryptoart.social stay separate git homes once split; they depend on published/shared packages rather than a single turbo root.

## Barter offers (before such.market launch)

Peer **bundle-for-bundle** trading on **Seaport 1.6** (nav: **Barter**). In scope for **phase-two such.market wow** — after marketplace buy/sell polish, before such.market public launch. Design: **[BARTER_OFFERS.md](./BARTER_OFFERS.md)** (gradual rollout; Phase 1 NFT/token bundles; compliance & anti-spam).

| Step | Owner |
| --- | --- |
| **`BarterFeeConfig` + conduit deploy** (deployer owner → multisig via `Ownable2Step`) | **Max** |
| Implementation phases 1–4 | Agent |

## Remaining — mainnet

| Step | Owner |
| --- | --- |
| **Ethereum LSSVM deploy** — checklist above | **Max** |
| Wire deployed addresses into Vercel + `lssvm-abis` | **Max** + Agent |
| `such.market` DNS → Vercel | **Max** |
| Production env vars (`NEXT_PUBLIC_*`, RPC URLs, optional `DATABASE_URL`) | **Max** |
| cryptoart.social embeds / deep links to pools & auctions | Agent |
| ERC-20 pool trading polish (day two) | Agent |
| Protocol fee / treasury monitoring | **Max** |

## Operator notes

- **Do not** use legacy miniapp `.env.local` Base mainnet factory/router values; TASKLIST documents wrong addresses. such.market hardcoded `8453` values are correct.
- Ethereum LSSVM: **env-only** until deploy — see `lib/chain-config.ts` and `ENV_VARS.md`.
- Never commit secrets; see `ENV_VARS.md`.

## References

- Base Sepolia: [BASE_TESTNET_DEPLOYMENT_SUMMARY.md](../../../packages/lssvm-contracts/BASE_TESTNET_DEPLOYMENT_SUMMARY.md)
- Base mainnet: [BASE_DEPLOYMENT_SUMMARY.md](../../../packages/lssvm-contracts/BASE_DEPLOYMENT_SUMMARY.md)
- Deploy guide (adapt for Ethereum): [DEPLOY_BASE.md](../../../packages/lssvm-contracts/DEPLOY_BASE.md)