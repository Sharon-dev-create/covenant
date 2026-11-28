// Verified public deployments from docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md, 2026-11-28.
export const financial = {
  base: {
    rpc: 'https://base-sepolia-rpc.publicnode.com',
    token: '0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9',
    market: '0x2e1DF1C633972B4C8e2d9148484f592A5b48e244',
    manager: '0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81',
    vault: '0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865',
    deploymentBlock: 64809957n,
  },
  unichain: {
    rpc: 'https://unichain-sepolia-rpc.publicnode.com',
    vault: '0x21AB80a429b48Cc4dFBE35308096930472f56954',
    deploymentBlock: 68989688n,
  },
} as const;

export const financialWriteNotice =
  'Financial submission and wallet signing are disabled pending operational approval. Financial Reactive, the registry and the callback receiver are not deployed.';
