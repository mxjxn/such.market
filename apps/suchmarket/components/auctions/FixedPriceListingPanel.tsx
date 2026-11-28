'use client'

import { formatEther } from 'viem'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import {
  MARKETPLACE_ABI,
  getMarketplaceAddress,
  type ContractListing,
} from '@/lib/marketplace'
import { TransactionStatus } from '@/components/TransactionStatus'

const ZERO = '0x0000000000000000000000000000000000000000'

export function FixedPriceListingPanel({
  chainId,
  listingId,
  listing,
}: {
  chainId: number
  listingId: bigint
  listing: ContractListing
}) {
  const { address } = useAccount()
  const { writeContract, data: hash, isPending, error } = useWriteContract()
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash })

  const isEth = listing.details.erc20 === ZERO
  const remaining = listing.details.totalAvailable - listing.totalSold
  const soldOut = remaining <= 0 || listing.finalized
  const price = listing.details.initialAmount
  const priceLabel = isEth
    ? `${formatEther(price)} ETH`
    : `${price.toString()} (ERC-20)`

  const buy = () => {
    if (!address || !isEth || soldOut) return
    writeContract({
      address: getMarketplaceAddress(chainId),
      abi: MARKETPLACE_ABI,
      functionName: 'bid',
      args: [Number(listingId), false],
      value: price,
    })
  }

  return (
    <div className="sm-card p-5 space-y-4">
      <p className="sm-play text-xs uppercase tracking-wider text-soft">Fixed price</p>
      <p className="sm-heading text-2xl tabular-nums">{priceLabel}</p>
      <p className="text-sm text-mute">
        {remaining} of {listing.details.totalAvailable} available · {listing.details.totalPerSale}{' '}
        per purchase
      </p>
      {!isEth ? (
        <p className="text-xs text-mute">
          ERC-20 asks need token approval before purchase — ETH listings buy in one click below.
        </p>
      ) : (
        <button
          type="button"
          className="sm-btn-primary w-full"
          disabled={!address || isPending || confirming || soldOut}
          onClick={buy}
        >
          {!address
            ? 'Connect wallet'
            : soldOut
              ? 'Sold out'
              : isPending || confirming
                ? 'Confirm in wallet…'
                : `Buy for ${formatEther(price)} ETH`}
        </button>
      )}
      {error && <p className="text-xs text-clay">{error.message}</p>}
      {hash && (
        <TransactionStatus
          status={
            isPending || confirming ? 'pending' : isSuccess ? 'success' : error ? 'error' : 'pending'
          }
          hash={hash}
          error={error ?? undefined}
        />
      )}
    </div>
  )
}
