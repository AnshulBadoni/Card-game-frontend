export interface StakeTier {
  amount: number;
  payout: number;
  minLevel: number;
  label: string;
}

export const STAKE_TIERS: StakeTier[] = [
  { amount: 0, payout: 0, minLevel: 1, label: "Free" },
  { amount: 100, payout: 150, minLevel: 1, label: "100G → 150G" },
  { amount: 200, payout: 250, minLevel: 3, label: "200G → 250G" },
  { amount: 500, payout: 700, minLevel: 6, label: "500G → 700G" },
  { amount: 1000, payout: 1500, minLevel: 10, label: "1000G → 1500G" },
  { amount: 2500, payout: 3750, minLevel: 15, label: "2500G → 3750G" },
];
